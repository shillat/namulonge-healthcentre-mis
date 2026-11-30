const pool = require("../config/db");

// Add laboratory result
const addLabResult = async (resultData) => {
    const { request_id, staff_id, result, result_date } = resultData;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const response = await client.query(
            `INSERT INTO lab_result
                (request_id, staff_id, result, result_date)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [request_id, staff_id, result, result_date]
        );
        await client.query(
            "UPDATE lab_requests SET status = 'Completed' WHERE request_id = $1",
            [request_id]
        );
        await client.query("COMMIT");
        return response.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Get all laboratory results
const getAllLabResults = async () => {
    const query = `
        SELECT * FROM lab_result
        ORDER BY result_id DESC;
    `;

    const response = await pool.query(query);
    return response.rows;
};

// Get laboratory result by ID
const getLabResultById = async (id) => {
    const query = `
        SELECT * FROM lab_result
        WHERE result_id = $1;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

// Update laboratory result
const updateLabResult = async (id, resultData) => {
    const { request_id, staff_id, result, result_date } = resultData;

    const query = `
        UPDATE lab_result
        SET request_id = $1,
            staff_id = $2,
            result = $3,
            result_date = $4
        WHERE result_id = $5
        RETURNING *;
    `;

    const values = [request_id, staff_id, result, result_date, id];

    const response = await pool.query(query, values);
    return response.rows[0];
};

// Delete laboratory result
const deleteLabResult = async (id) => {
    const query = `
        DELETE FROM lab_result
        WHERE result_id = $1
        RETURNING *;
    `;

    const response = await pool.query(query, [id]);
    return response.rows[0];
};

module.exports = {
    addLabResult,
    getAllLabResults,
    getLabResultById,
    updateLabResult,
    deleteLabResult
};