const pool = require("../config/db");

const placeholderDoctors = [
    "DR. NAGOBI LYNN",
    "DR. SSEBULIME DEUS",
    "DR. MUSAMBI FRANK"
];

const ensurePlaceholderDoctors = async () => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('namulonge-hc-placeholder-doctors'))"
        );

        for (const staffName of placeholderDoctors) {
            const existing = await client.query(
                `SELECT staff_id, role
                 FROM staff
                 WHERE lower(trim(staff_name)) = lower($1)
                 ORDER BY staff_id
                 LIMIT 1
                 FOR UPDATE`,
                [staffName]
            );

            if (existing.rows.length === 0) {
                await client.query(
                    "INSERT INTO staff (staff_name, role) VALUES ($1, $2)",
                    [staffName, "doctor"]
                );
            } else if (String(existing.rows[0].role).toLowerCase() !== "doctor") {
                await client.query(
                    "UPDATE staff SET role = $1 WHERE staff_id = $2",
                    ["doctor", existing.rows[0].staff_id]
                );
            }
        }

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Create staff member
const createStaff = async (staff_name, role) => {
    const result = await pool.query(
        `INSERT INTO staff (staff_name, role)
         VALUES ($1, $2)
         RETURNING *`,
        [staff_name, role]
    );

    return result.rows[0];
};

// Get all staff members
const getAllStaff = async () => {
    const result = await pool.query(
        "SELECT * FROM staff ORDER BY staff_id"
    );

    return result.rows;
};

const getDoctorStaff = async () => {
    const result = await pool.query(
        `SELECT DISTINCT ON (lower(trim(staff_name))) *
         FROM staff
         WHERE lower(trim(role)) = 'doctor'
         ORDER BY lower(trim(staff_name)), staff_id`
    );

    return result.rows;
};

// Get staff member by ID
const getStaffById = async (staff_id) => {
    const result = await pool.query(
        "SELECT * FROM staff WHERE staff_id = $1",
        [staff_id]
    );

    return result.rows[0];
};

// Update staff member
const updateStaff = async (staff_id, staff_name, role) => {
    const result = await pool.query(
        `UPDATE staff
         SET staff_name = $1,
             role = $2
         WHERE staff_id = $3
         RETURNING *`,
        [staff_name, role, staff_id]
    );

    return result.rows[0];
};

// Delete staff member
const deleteStaff = async (staff_id) => {
    const result = await pool.query(
        `DELETE FROM staff
         WHERE staff_id = $1
         RETURNING *`,
        [staff_id]
    );

    return result.rows[0];
};

module.exports = {
    ensurePlaceholderDoctors,
    createStaff,
    getAllStaff,
    getDoctorStaff,
    getStaffById,
    updateStaff,
    deleteStaff
};