const express = require("express");
const router = express.Router();

const labResultController = require("../controllers/labResultController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Add laboratory result
router.post(
    "/",
    authorizeRoles("laboratory"),
    labResultController.addLabResult
);

// Get all laboratory results
router.get(
    "/",
    authorizeRoles("administrator", "doctor", "laboratory"),
    labResultController.getAllLabResults
);

// Get laboratory result by ID
router.get(
    "/:id",
    authorizeRoles("administrator", "doctor", "laboratory"),
    labResultController.getLabResultById
);

// Update laboratory result
router.put(
    "/:id",
    authorizeRoles("laboratory"),
    labResultController.updateLabResult
);

// Delete laboratory result
router.delete(
    "/:id",
    authorizeRoles("laboratory"),
    labResultController.deleteLabResult
);

module.exports = router;