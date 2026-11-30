const pool = require("../config/db");

const placeholderMedicines = [
    "Paracetamol",
    "Ibuprofen",
    "Amoxicillin",
    "Metronidazole",
    "Ciprofloxacin",
    "Azithromycin",
    "Artemether/Lumefantrine",
    "Amlodipine",
    "Losartan",
    "Omeprazole",
    "Cetirizine",
    "Folic Acid",
    "Ferrous Sulphate",
    "Diclofenac",
    "Prednisolone",
    "Amoxicillin Capsules",
    "Doxycycline",
    "Flucloxacillin",
    "Omeprazole Capsules",
    "Paracetamol Syrup",
    "Amoxicillin Suspension",
    "Metronidazole Suspension",
    "Cetirizine Syrup",
    "Ibuprofen Suspension",
    "Zinc Sulphate Syrup",
    "Ceftriaxone Injection",
    "Gentamicin Injection",
    "Diclofenac Injection",
    "Hydrocortisone Injection",
    "Artesunate Injection",
    "Vitamin B Complex Injection",
    "Benzathine Penicillin Injection",
    "Magnesium Sulphate Injection",
    "Adrenaline Injection",
    "Hydrocortisone Cream",
    "Clotrimazole Cream",
    "Mupirocin Ointment",
    "Zinc Oxide Cream",
    "Chloramphenicol Eye Drops",
    "Normal Saline",
    "Oral Rehydration Salts (ORS)"
];

const ensureMedicineStockFields = async () => {
    await pool.query(`
        ALTER TABLE medicine
            ADD COLUMN IF NOT EXISTS quantity_in_stock integer NOT NULL DEFAULT 0
    `);
    await pool.query(`
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'medicine_quantity_in_stock_nonnegative'
                  AND conrelid = 'medicine'::regclass
            ) THEN
                ALTER TABLE medicine
                    ADD CONSTRAINT medicine_quantity_in_stock_nonnegative
                    CHECK (quantity_in_stock >= 0);
            END IF;
        END
        $$
    `);
};

const ensurePlaceholderMedicines = async () => {
    const client = await pool.connect();
    let inserted = 0;

    try {
        await client.query("BEGIN");
        await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('namulonge-hc-placeholder-medicines'))"
        );

        for (const medicineName of placeholderMedicines) {
            const existing = await client.query(
                `SELECT medicine_id, description
                 FROM medicine
                 WHERE lower(trim(medicine_name)) = lower($1)
                 ORDER BY medicine_id
                `,
                [medicineName]
            );

            const seededRows = existing.rows.filter(row =>
                (row.description || "").startsWith("Dosage form: ") &&
                (row.description || "").includes("Testing catalogue only;")
            );
            for (const row of seededRows) {
                await client.query(
                    "UPDATE medicine SET description = '' WHERE medicine_id = $1",
                    [row.medicine_id]
                );
            }

            if (existing.rows.length > 0) continue;

            await client.query(
                `INSERT INTO medicine (medicine_name, description)
                 VALUES ($1, '')`,
                [medicineName]
            );
            inserted += 1;
        }

        await client.query("COMMIT");
        return inserted;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Add medicine
const addMedicine = async (medicineData) => {
    const {
        medicine_name,
        description,
        quantity_in_stock = 0
    } = medicineData;

    const query = `
        INSERT INTO medicine
        (medicine_name, description, quantity_in_stock)
        VALUES ($1, $2, $3)
        RETURNING *;
    `;

    const values = [medicine_name, description, quantity_in_stock];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Get all medicines
const getAllMedicines = async () => {
    const query = `
        SELECT * FROM medicine
        ORDER BY medicine_id DESC;
    `;

    const response = await pool.query(query);
    return response.rows;
};

// Get medicine by ID
const getMedicineById = async (id) => {
    const query = `
        SELECT * FROM medicine
        WHERE medicine_id = $1;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

// Update medicine
const updateMedicine = async (id, medicineData) => {
    const { medicine_name, description, quantity_in_stock } = medicineData;

    const query = `
        UPDATE medicine
        SET medicine_name = $1,
            description = $2,
            quantity_in_stock = COALESCE($3, quantity_in_stock)
        WHERE medicine_id = $4
        RETURNING *;
    `;

    const values = [medicine_name, description, quantity_in_stock, id];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Delete medicine
const deleteMedicine = async (id) => {
    const query = `
        DELETE FROM medicine
        WHERE medicine_id = $1
        RETURNING *;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

module.exports = {
    ensureMedicineStockFields,
    ensurePlaceholderMedicines,
    addMedicine,
    getAllMedicines,
    getMedicineById,
    updateMedicine,
    deleteMedicine
};