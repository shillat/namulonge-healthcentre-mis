const express = require("express");
const performanceReportController = require("../controllers/performanceReportController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("administrator"));
router.get("/", performanceReportController.getPerformanceReport);

module.exports = router;
