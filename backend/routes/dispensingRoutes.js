const express = require("express");
const router = express.Router();

const dispensingController = require("../controllers/dispensingController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Add dispensing record
router.post(
    "/",
    authorizeRoles("pharmacist"),
    dispensingController.addDispensing
);

// Get all dispensing records
router.get(
    "/",
    authorizeRoles("administrator", "pharmacist"),
    dispensingController.getAllDispensing
);

// Get dispensing record by ID
router.get(
    "/:id",
    authorizeRoles("administrator", "pharmacist"),
    dispensingController.getDispensingById
);

// Update dispensing record
router.put(
    "/:id",
    authorizeRoles("pharmacist"),
    dispensingController.updateDispensing
);

// Delete dispensing record
router.delete(
    "/:id",
    authorizeRoles("pharmacist"),
    dispensingController.deleteDispensing
);

module.exports = router;