const userAccountModel = require("../models/userAccountModel");
const bcrypt = require("bcryptjs");

// Create user account
const createUserAccount = async (req, res) => {

    try {

        const { staff_id, username, password, account_role } = req.body;

        if (!staff_id || !username || !password || !account_role) {
            return res.status(400).json({
                message: "All account fields are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        // Hash password
        const password_hash = await bcrypt.hash(password, 12);

        const newAccount = await userAccountModel.createUserAccount(
            staff_id,
            username.trim(),
            password_hash,
            account_role
        );

        res.status(201).json({
            message: "User account created successfully",
            account: newAccount
        });

    } catch (error) {

        console.error(error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Username already exists."
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                message: "The selected staff member does not exist."
            });
        }

        res.status(500).json({
            message: "Error creating user account."
        });
    }
};


// Get all user accounts
const getAllUserAccounts = async (req, res) => {

    try {

        const accounts = await userAccountModel.getAllUserAccounts();

        res.status(200).json(accounts);

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            message: "Error retrieving user accounts."
        });
    }
};


// Get user account by ID
const getUserAccountById = async (req, res) => {

    try {

        const account = await userAccountModel.getUserAccountById(
            req.params.id
        );

        if (!account) {
            return res.status(404).json({
                message: "User account not found."
            });
        }

        res.status(200).json(account);

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            message: "Error retrieving user account."
        });
    }
};


// Update user account
const updateUserAccount = async (req, res) => {

    try {

        const { staff_id, username, password, account_role } = req.body;

        if (!staff_id || !username || !account_role) {
            return res.status(400).json({
                message: "Staff, username and role are required."
            });
        }

        let password_hash = null;

        // Only hash password if a new one is provided
        if (password) {

            if (password.length < 8) {
                return res.status(400).json({
                    message: "Password must contain at least 8 characters."
                });
            }

            password_hash = await bcrypt.hash(password, 12);
        }

        const updatedAccount = await userAccountModel.updateUserAccount(
            req.params.id,
            staff_id,
            username.trim(),
            password_hash,
            account_role
        );

        if (!updatedAccount) {
            return res.status(404).json({
                message: "User account not found."
            });
        }

        res.status(200).json({
            message: "User account updated successfully",
            account: updatedAccount
        });

    } catch (error) {

        console.error(error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Username already exists."
            });
        }

        res.status(500).json({
            message: "Error updating user account."
        });
    }
};


// Delete user account
const deleteUserAccount = async (req, res) => {

    try {

        const deletedAccount = await userAccountModel.deleteUserAccount(
            req.params.id
        );

        if (!deletedAccount) {
            return res.status(404).json({
                message: "User account not found."
            });
        }

        res.status(200).json({
            message: "User account deleted successfully."
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            message: "Error deleting user account."
        });
    }
};


module.exports = {
    createUserAccount,
    getAllUserAccounts,
    getUserAccountById,
    updateUserAccount,
    deleteUserAccount
};