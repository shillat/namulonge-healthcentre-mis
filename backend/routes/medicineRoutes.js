const express = require("express");
const router = express.Router();

const medicineController = require("../controllers/medicineController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Add medicine
router.post(
    "/",
    authorizeRoles("pharmacist"),
    medicineController.addMedicine
);

// Get all medicines
router.get(
    "/",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    medicineController.getAllMedicines
);

// Get medicine by ID
router.get(
    "/:id",
    authorizeRoles("administrator", "doctor", "pharmacist"),
    medicineController.getMedicineById
);

// Update medicine
router.put(
    "/:id",
    authorizeRoles("pharmacist"),
    medicineController.updateMedicine
);

// Delete medicine
router.delete(
    "/:id",
    authorizeRoles("pharmacist"),
    medicineController.deleteMedicine
);

module.exports = router;