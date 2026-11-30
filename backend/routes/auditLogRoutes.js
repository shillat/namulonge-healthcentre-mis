const express = require("express");
const auditLogController = require("../controllers/auditLogController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("administrator"));
router.get("/", auditLogController.getAuditLogs);

module.exports = router;
