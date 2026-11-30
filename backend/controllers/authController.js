const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { recordAuditEvent } = require("../services/auditLogService");

const recordLogin = (req, username, outcome, account = null) =>
    recordAuditEvent({
        category: "login",
        userId: account?.user_id,
        staffId: account?.staff_id,
        username: account?.username || username || null,
        staffName: account?.staff_name,
        role: account?.account_role,
        action: "Login",
        module: "Security",
        outcome,
        ipAddress: req.ip
    });

const logout = async (req, res) => {
    try {
        await recordAuditEvent({
            category: "session",
            userId: req.user.user_id,
            staffId: req.user.staff_id,
            username: req.user.username,
            staffName: req.user.staff_name,
            role: req.user.role,
            action: "Logout",
            module: "Security",
            outcome: "Successful",
            relatedLoginId: req.user.login_audit_id,
            ipAddress: req.ip
        });
        res.status(200).json({ message: "Logout recorded successfully." });
    } catch (error) {
        console.error("Logout recording error:", error.message);
        res.status(500).json({ message: "Unable to record logout." });
    }
};

// Staff login
const login = async (req, res) => {
    const username = typeof req.body?.username === "string"
        ? req.body.username.trim().slice(0, 255)
        : "";
    let loginEventRecorded = false;
    try {
        const password = typeof req.body?.password === "string"
            ? req.body.password
            : "";
        if (!username || !password) {
            await recordLogin(req, username, "Failed");
            loginEventRecorded = true;
            return res.status(400).json({
                message: "Please enter your username and password."
            });
        }

        // Find account
        const result = await pool.query(
            `SELECT account.user_id, account.staff_id, account.username,
                    account.password_hash, account.account_role, staff.staff_name
             FROM user_accounts account
             LEFT JOIN staff ON staff.staff_id = account.staff_id
             WHERE account.username = $1`,
            [username.trim()]
        );

        if (result.rows.length === 0) {
            await recordLogin(req, username, "Failed");
            loginEventRecorded = true;
            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        const account = result.rows[0];

        // Verify password
        const passwordMatch = await bcrypt.compare(
            password,
            account.password_hash
        );

        if (!passwordMatch) {
            await recordLogin(req, username, "Failed", account);
            loginEventRecorded = true;
            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        const loginAuditId = await recordLogin(req, username, "Successful", account);
        loginEventRecorded = true;

        // Generate token
        const token = jwt.sign(
            {
                user_id: account.user_id,
                staff_id: account.staff_id,
                username: account.username,
                role: account.account_role,
                staff_name: account.staff_name,
                login_audit_id: loginAuditId
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "8h"
            }
        );

        // Successful login
        res.status(200).json({
            message: "Login successful",

            token: token,

            user: {
                user_id: account.user_id,
                staff_id: account.staff_id,
                username: account.username,
                role: account.account_role,
                staff_name: account.staff_name
            }
        });

    } catch (error) {
        if (!loginEventRecorded) {
            try {
                await recordLogin(req, username, "Failed");
            } catch (auditError) {
                console.error("Failed login recording error:", auditError.message);
            }
        }
        console.error("Login error:", error.message);

        res.status(500).json({
            message: "An error occurred during login."
        });
    }
};

module.exports = {
    login,
    logout
};