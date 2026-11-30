const pool = require("../config/db");

// Create user account
const createUserAccount = async (
    staff_id,
    username,
    password_hash,
    account_role
) => {

    const result = await pool.query(
        `INSERT INTO user_accounts
        (staff_id, username, password_hash, account_role)
        VALUES ($1, $2, $3, $4)
        RETURNING user_id, staff_id, username, account_role`,
        [staff_id, username, password_hash, account_role]
    );

    return result.rows[0];
};


// Get all user accounts
const getAllUserAccounts = async () => {

    const result = await pool.query(
        `SELECT user_id, staff_id, username, account_role
         FROM user_accounts
         ORDER BY user_id`
    );

    return result.rows;
};


// Get user account by ID
const getUserAccountById = async (user_id) => {

    const result = await pool.query(
        `SELECT user_id, staff_id, username, account_role
         FROM user_accounts
         WHERE user_id = $1`,
        [user_id]
    );

    return result.rows[0];
};


// Update user account
const updateUserAccount = async (
    user_id,
    staff_id,
    username,
    password_hash,
    account_role
) => {

    let result;

    if (password_hash) {

        result = await pool.query(
            `UPDATE user_accounts
             SET staff_id = $1,
                 username = $2,
                 password_hash = $3,
                 account_role = $4
             WHERE user_id = $5
             RETURNING user_id, staff_id, username, account_role`,
            [staff_id, username, password_hash, account_role, user_id]
        );

    } else {

        result = await pool.query(
            `UPDATE user_accounts
             SET staff_id = $1,
                 username = $2,
                 account_role = $3
             WHERE user_id = $4
             RETURNING user_id, staff_id, username, account_role`,
            [staff_id, username, account_role, user_id]
        );
    }

    return result.rows[0];
};


// Delete user account
const deleteUserAccount = async (user_id) => {

    const result = await pool.query(
        `DELETE FROM user_accounts
         WHERE user_id = $1
         RETURNING user_id`,
        [user_id]
    );

    return result.rows[0];
};


module.exports = {
    createUserAccount,
    getAllUserAccounts,
    getUserAccountById,
    updateUserAccount,
    deleteUserAccount
};