const pool = require("../config/db");

const ensurePrescriptionDateTime = async () => {
    await pool.query(`
        ALTER TABLE prescription
            ADD COLUMN IF NOT EXISTS prescription_datetime timestamp without time zone
    `);
    await pool.query(`
        UPDATE prescription
        SET prescription_datetime = COALESCE(
            prescription_date::timestamp,
            CURRENT_TIMESTAMP
        )
        WHERE prescription_datetime IS NULL
    `);
    await pool.query(`
        ALTER TABLE prescription
            ALTER COLUMN prescription_datetime SET DEFAULT CURRENT_TIMESTAMP,
            ALTER COLUMN prescription_datetime SET NOT NULL
    `);
};

const prescriptionSelect = `
    SELECT prescription.*, consultations.patient_id, patients.patient_name,
           staff.staff_name AS doctor_name,
           CASE
               WHEN EXISTS (
                   SELECT 1
                   FROM dispensing AS legacy
                   WHERE legacy.prescription_id = prescription.prescription_id
                     AND legacy.prescription_detail_id IS NULL
               ) THEN 'Completed'
               WHEN EXISTS (
                   SELECT 1
                   FROM prescription_detail AS detail
                   WHERE detail.prescription_id = prescription.prescription_id
               ) AND NOT EXISTS (
                   SELECT 1
                   FROM prescription_detail AS detail
                   WHERE detail.prescription_id = prescription.prescription_id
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
    FROM prescription
    LEFT JOIN consultations
        ON consultations.consultation_id = prescription.consultation_id
    LEFT JOIN patients
        ON patients.patient_id = consultations.patient_id
    LEFT JOIN staff
        ON staff.staff_id = prescription.staff_id
`;

// Add prescription
const addPrescription = async (prescriptionData) => {
    const { consultation_id, staff_id, prescription_date, details = [] } = prescriptionData;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const prescriptionResult = await client.query(
            `INSERT INTO prescription (consultation_id, staff_id, prescription_date)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [consultation_id, staff_id, prescription_date]
        );
        const prescription = prescriptionResult.rows[0];
        const savedDetails = [];

        for (const detail of details) {
            const detailResult = await client.query(
                `INSERT INTO prescription_detail
                    (prescription_id, medicine_id, dosage, frequency, duration, quantity, instructions)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)
                 RETURNING *`,
                [
                    prescription.prescription_id,
                    detail.medicine_id,
                    detail.dosage,
                    detail.frequency,
                    detail.duration,
                    detail.quantity,
                    detail.instructions || ""
                ]
            );
            savedDetails.push(detailResult.rows[0]);
        }

        await client.query("COMMIT");
        return {
            ...prescription,
            prescription_status: "Pending",
            details: savedDetails
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Get all prescriptions
const getAllPrescriptions = async () => {
    const query = `${prescriptionSelect}
        ORDER BY prescription.prescription_datetime DESC,
                 prescription.prescription_id DESC`;

    const response = await pool.query(query);
    return response.rows;
};

// Get prescription by ID
const getPrescriptionById = async (id) => {
    const query = `${prescriptionSelect}
        WHERE prescription.prescription_id = $1`;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

// Update prescription
const updatePrescription = async (id, prescriptionData) => {
    const { consultation_id, staff_id, prescription_date } = prescriptionData;

    const query = `
        UPDATE prescription
        SET consultation_id = $1,
            staff_id = $2,
            prescription_date = $3
        WHERE prescription_id = $4
        RETURNING *;
    `;

    const values = [consultation_id, staff_id, prescription_date, id];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Delete prescription
const deletePrescription = async (id) => {
    const query = `
        DELETE FROM prescription
        WHERE prescription_id = $1
        RETURNING *;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

module.exports = {
    ensurePrescriptionDateTime,
    addPrescription,
    getAllPrescriptions,
    getPrescriptionById,
    updatePrescription,
    deletePrescription
};