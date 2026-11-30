const express = require("express");
const router = express.Router();

const prescriptionDetailController = require("../controllers/prescriptionDetailController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Add prescription detail
router.post(
    "/",
    authorizeRoles("doctor"),
    prescriptionDetailController.addPrescriptionDetail
);

// Get all prescription details
router.get(
    "/",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    prescriptionDetailController.getAllPrescriptionDetails
);

// Get details by prescription ID
router.get(
    "/prescription/:prescriptionId",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    prescriptionDetailController.getDetailsByPrescriptionId
);

// Get prescription detail by ID
router.get(
    "/:id",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    prescriptionDetailController.getPrescriptionDetailById
);

// Update prescription detail
router.put(
    "/:id",
    authorizeRoles("doctor"),
    prescriptionDetailController.updatePrescriptionDetail
);

// Delete prescription detail
router.delete(
    "/:id",
    authorizeRoles("doctor"),
    prescriptionDetailController.deletePrescriptionDetail
);

module.exports = router;