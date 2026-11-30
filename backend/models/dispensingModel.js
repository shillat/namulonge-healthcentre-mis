const pool = require("../config/db");

const ensureDispensingFields = async () => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        await client.query(`
            ALTER TABLE dispensing
                ADD COLUMN IF NOT EXISTS prescription_detail_id integer
                    REFERENCES prescription_detail(detail_id),
                ADD COLUMN IF NOT EXISTS medicine_id integer
                    REFERENCES medicine(medicine_id),
                ADD COLUMN IF NOT EXISTS patient_id integer
                    REFERENCES patients(patient_id),
                ADD COLUMN IF NOT EXISTS quantity_dispensed integer
        `);
        await client.query(`
            UPDATE dispensing AS record
            SET patient_id = consultation.patient_id
            FROM prescription
            JOIN consultations AS consultation
                ON consultation.consultation_id = prescription.consultation_id
            WHERE record.prescription_id = prescription.prescription_id
              AND record.patient_id IS NULL
        `);
        await client.query(`
            ALTER TABLE dispensing
                ALTER COLUMN patient_id SET NOT NULL,
                DROP CONSTRAINT IF EXISTS dispensing_prescription_id_key
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'dispensing_quantity_dispensed_positive'
                      AND conrelid = 'dispensing'::regclass
                ) THEN
                    ALTER TABLE dispensing
                        ADD CONSTRAINT dispensing_quantity_dispensed_positive
                        CHECK (quantity_dispensed IS NULL OR quantity_dispensed > 0);
                END IF;
            END
            $$
        `);
        await client.query(`
            CREATE INDEX IF NOT EXISTS dispensing_detail_idx
            ON dispensing (prescription_detail_id)
        `);
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const dispensingSelect = `
    SELECT record.*,
           patient.patient_name,
           prescription.prescription_datetime,
           medicine.medicine_name,
           staff.staff_name AS pharmacist_name,
           CASE
               WHEN EXISTS (
                   SELECT 1
                   FROM dispensing AS legacy
                   WHERE legacy.prescription_id = record.prescription_id
                     AND legacy.prescription_detail_id IS NULL
               ) THEN 'Completed'
               WHEN NOT EXISTS (
                   SELECT 1
                   FROM prescription_detail AS detail
                   WHERE detail.prescription_id = record.prescription_id
               ) THEN 'Pending'
               WHEN NOT EXISTS (
                   SELECT 1
                   FROM prescription_detail AS detail
                   WHERE detail.prescription_id = record.prescription_id
                     AND (
                         COALESCE((
                             SELECT SUM(dispensed.quantity_dispensed)
                             FROM dispensing AS dispensed
                             WHERE dispensed.prescription_detail_id = detail.detail_id
                         ), 0) < detail.quantity
                         OR detail.quantity IS NULL
                         OR detail.quantity <= 0
                     )
               ) THEN 'Completed'
               ELSE 'Pending'
           END AS prescription_status
    FROM dispensing AS record
    LEFT JOIN prescription
        ON prescription.prescription_id = record.prescription_id
    LEFT JOIN patients AS patient ON patient.patient_id = record.patient_id
    LEFT JOIN medicine ON medicine.medicine_id = record.medicine_id
    LEFT JOIN staff ON staff.staff_id = record.staff_id
`;

const getDispensingById = async (id) => {
    const response = await pool.query(
        `${dispensingSelect} WHERE record.dispensing_id = $1`,
        [id]
    );
    return response.rows[0];
};

const getAllDispensing = async () => {
    const response = await pool.query(
        `${dispensingSelect} ORDER BY record.dispensing_id DESC`
    );
    return response.rows;
};

const getPrescriptionDetailForDispensing = async (client, detailId) => {
    const response = await client.query(`
        SELECT detail.detail_id,
               detail.prescription_id,
               detail.medicine_id,
               detail.quantity AS prescribed_quantity,
               consultation.patient_id
        FROM prescription_detail AS detail
        JOIN prescription
            ON prescription.prescription_id = detail.prescription_id
        JOIN consultations AS consultation
            ON consultation.consultation_id = prescription.consultation_id
        WHERE detail.detail_id = $1
        FOR UPDATE OF detail
    `, [detailId]);
    return response.rows[0];
};

const assertDispensingCapacity = async (
    client,
    prescription,
    quantityDispensed,
    excludedDispensingId = null
) => {
    const legacy = await client.query(`
        SELECT 1
        FROM dispensing
        WHERE prescription_id = $1
          AND prescription_detail_id IS NULL
          AND ($2::integer IS NULL OR dispensing_id <> $2)
        LIMIT 1
    `, [prescription.prescription_id, excludedDispensingId]);

    if (legacy.rowCount > 0) {
        const error = new Error(
            "This prescription has an existing dispensing record without item-level quantity details."
        );
        error.code = "PRESCRIPTION_ALREADY_DISPENSED";
        throw error;
    }

    const total = await client.query(`
        SELECT COALESCE(SUM(quantity_dispensed), 0)::integer AS quantity_dispensed
        FROM dispensing
        WHERE prescription_detail_id = $1
          AND ($2::integer IS NULL OR dispensing_id <> $2)
    `, [prescription.detail_id, excludedDispensingId]);
    const remaining = Number(prescription.prescribed_quantity) -
        Number(total.rows[0].quantity_dispensed);

    if (remaining <= 0) {
        const error = new Error("This prescribed medicine has already been fully dispensed.");
        error.code = "PRESCRIPTION_ALREADY_DISPENSED";
        throw error;
    }

    if (quantityDispensed > remaining) {
        const error = new Error(
            `Only ${remaining} more unit(s) can be dispensed for this prescribed medicine.`
        );
        error.code = "DISPENSING_QUANTITY_EXCEEDS_REMAINING";
        throw error;
    }
};

const validateAndLockPrescriptionDetail = async (client, dispensingData) => {
    const prescription = await getPrescriptionDetailForDispensing(
        client,
        dispensingData.prescription_detail_id
    );

    if (!prescription ||
        prescription.prescription_id !== dispensingData.prescription_id ||
        prescription.medicine_id !== dispensingData.medicine_id) {
        const error = new Error(
            "Select a medicine that belongs to the selected prescription."
        );
        error.code = "INVALID_PRESCRIPTION_MEDICINE";
        throw error;
    }

    return prescription;
};

const applyMedicineStockChange = async (client, newRecord, oldRecord = null) => {
    const stockChanges = new Map();
    const addChange = (medicineId, quantity) => {
        if (!medicineId || !quantity) return;
        const id = Number(medicineId);
        stockChanges.set(id, (stockChanges.get(id) || 0) + quantity);
    };

    if (oldRecord) {
        addChange(oldRecord.medicine_id, Number(oldRecord.quantity_dispensed || 0));
    }
    if (newRecord) {
        addChange(newRecord.medicine_id, -Number(newRecord.quantity_dispensed));
    }

    const medicineIds = [...stockChanges.keys()].sort((first, second) => first - second);
    if (medicineIds.length === 0) return;

    const response = await client.query(`
        SELECT medicine_id, quantity_in_stock
        FROM medicine
        WHERE medicine_id = ANY($1::integer[])
        ORDER BY medicine_id
        FOR UPDATE
    `, [medicineIds]);

    for (const medicine of response.rows) {
        const nextQuantity = Number(medicine.quantity_in_stock) +
            stockChanges.get(Number(medicine.medicine_id));
        if (nextQuantity < 0) {
            const error = new Error(
                `Only ${medicine.quantity_in_stock} unit(s) of this medicine are currently in stock.`
            );
            error.code = "INSUFFICIENT_MEDICINE_STOCK";
            throw error;
        }
        await client.query(`
            UPDATE medicine
            SET quantity_in_stock = $2
            WHERE medicine_id = $1
        `, [medicine.medicine_id, nextQuantity]);
    }
};

const addDispensing = async (dispensingData) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const prescription = await validateAndLockPrescriptionDetail(client, dispensingData);
        await assertDispensingCapacity(
            client,
            prescription,
            dispensingData.quantity_dispensed
        );
        await applyMedicineStockChange(client, dispensingData);
        const response = await client.query(`
            INSERT INTO dispensing (
                prescription_id,
                prescription_detail_id,
                medicine_id,
                patient_id,
                staff_id,
                quantity_dispensed,
                dispensing_date
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING dispensing_id
        `, [
            prescription.prescription_id,
            prescription.detail_id,
            prescription.medicine_id,
            prescription.patient_id,
            dispensingData.staff_id,
            dispensingData.quantity_dispensed,
            dispensingData.dispensing_date
        ]);
        await client.query("COMMIT");
        return getDispensingById(response.rows[0].dispensing_id);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const updateDispensing = async (id, dispensingData) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const existing = await client.query(
            "SELECT * FROM dispensing WHERE dispensing_id = $1 FOR UPDATE",
            [id]
        );

        if (existing.rowCount === 0) {
            await client.query("COMMIT");
            return undefined;
        }

        const prescription = await validateAndLockPrescriptionDetail(client, dispensingData);
        await assertDispensingCapacity(
            client,
            prescription,
            dispensingData.quantity_dispensed,
            Number(id)
        );
        await applyMedicineStockChange(
            client,
            dispensingData,
            existing.rows[0]
        );
        await client.query(`
            UPDATE dispensing
            SET prescription_id = $1,
                prescription_detail_id = $2,
                medicine_id = $3,
                patient_id = $4,
                staff_id = $5,
                quantity_dispensed = $6,
                dispensing_date = $7
            WHERE dispensing_id = $8
        `, [
            prescription.prescription_id,
            prescription.detail_id,
            prescription.medicine_id,
            prescription.patient_id,
            dispensingData.staff_id,
            dispensingData.quantity_dispensed,
            dispensingData.dispensing_date,
            id
        ]);
        await client.query("COMMIT");
        return getDispensingById(id);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Get dispensing record by ID
const getDispensingRecordById = async (id) => getDispensingById(id);

// Delete dispensing record
const deleteDispensing = async (id) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const existing = await client.query(
            "SELECT * FROM dispensing WHERE dispensing_id = $1 FOR UPDATE",
            [id]
        );
        if (existing.rowCount === 0) {
            await client.query("COMMIT");
            return undefined;
        }

        await applyMedicineStockChange(client, null, existing.rows[0]);
        const response = await client.query(`
            DELETE FROM dispensing
            WHERE dispensing_id = $1
            RETURNING *
        `, [id]);
        await client.query("COMMIT");
        return response.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    ensureDispensingFields,
    addDispensing,
    getAllDispensing,
    getDispensingRecordById,
    updateDispensing,
    deleteDispensing
};
