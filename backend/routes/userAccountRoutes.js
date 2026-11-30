const express = require("express");
const router = express.Router();

const userAccountController = require("../controllers/userAccountController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Only administrators can manage accounts
router.use(authenticateToken, authorizeRoles("administrator"));

// Create account
router.post("/", userAccountController.createUserAccount);

// Get all accounts
router.get("/", userAccountController.getAllUserAccounts);

// Get account by ID
router.get("/:id", userAccountController.getUserAccountById);

// Update account
router.put("/:id", userAccountController.updateUserAccount);

// Delete account
router.delete("/:id", userAccountController.deleteUserAccount);

module.exports = router;