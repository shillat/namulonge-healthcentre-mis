const express = require("express");
const router = express.Router();

const prescriptionController = require("../controllers/prescriptionController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Add prescription
router.post(
    "/",
    authorizeRoles("doctor"),
    prescriptionController.addPrescription
);

// Get all prescriptions
router.get(
    "/",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    prescriptionController.getAllPrescriptions
);

// Get prescription by ID
router.get(
    "/:id",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    prescriptionController.getPrescriptionById
);

// Update prescription
router.put(
    "/:id",
    authorizeRoles("doctor"),
    prescriptionController.updatePrescription
);

// Delete prescription
router.delete(
    "/:id",
    authorizeRoles("doctor"),
    prescriptionController.deletePrescription
);

module.exports = router;