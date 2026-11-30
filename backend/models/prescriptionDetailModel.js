const pool = require("../config/db");

const ensurePrescriptionInstructions = async () => {
    await pool.query(`
        ALTER TABLE prescription_detail
            ADD COLUMN IF NOT EXISTS instructions text NOT NULL DEFAULT ''
    `);
};

// Add prescription detail
const addPrescriptionDetail = async (detailData) => {
    const {
        prescription_id,
        medicine_id,
        dosage,
        frequency,
        duration,
        quantity,
        instructions = ""
    } = detailData;

    const query = `
        INSERT INTO prescription_detail
        (prescription_id, medicine_id, dosage, frequency, duration, quantity, instructions)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *;
    `;

    const values = [
        prescription_id,
        medicine_id,
        dosage,
        frequency,
        duration,
        quantity,
        instructions ?? ""
    ];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Get all prescription details
const getAllPrescriptionDetails = async () => {
    const query = `
        SELECT * FROM prescription_detail
        ORDER BY detail_id DESC;
    `;

    const response = await pool.query(query);
    return response.rows;
};

// Get prescription detail by ID
const getPrescriptionDetailById = async (id) => {
    const query = `
        SELECT * FROM prescription_detail
        WHERE detail_id = $1;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

// Get details belonging to a particular prescription
const getDetailsByPrescriptionId = async (prescriptionId) => {
    const query = `
        SELECT * FROM prescription_detail
        WHERE prescription_id = $1
        ORDER BY detail_id ASC;
    `;

    const response = await pool.query(query, [prescriptionId]);
    return response.rows;
};

// Update prescription detail
const updatePrescriptionDetail = async (id, detailData) => {
    const {
        prescription_id,
        medicine_id,
        dosage,
        frequency,
        duration,
        quantity,
        instructions
    } = detailData;

    const query = `
        UPDATE prescription_detail
        SET prescription_id = $1,
            medicine_id = $2,
            dosage = $3,
            frequency = $4,
            duration = $5,
            quantity = $6,
            instructions = COALESCE($7, instructions)
        WHERE detail_id = $8
        RETURNING *;
    `;

    const values = [
        prescription_id,
        medicine_id,
        dosage,
        frequency,
        duration,
        quantity,
        instructions ?? null,
        id
    ];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Delete prescription detail
const deletePrescriptionDetail = async (id) => {
    const query = `
        DELETE FROM prescription_detail
        WHERE detail_id = $1
        RETURNING *;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

module.exports = {
    ensurePrescriptionInstructions,
    addPrescriptionDetail,
    getAllPrescriptionDetails,
    getPrescriptionDetailById,
    getDetailsByPrescriptionId,
    updatePrescriptionDetail,
    deletePrescriptionDetail
};