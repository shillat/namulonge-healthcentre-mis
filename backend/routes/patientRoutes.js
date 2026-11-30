const express = require('express');

const router = express.Router();

const patientController = require('../controllers/patientController');
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Register a new patient
router.post(
    '/',
    authorizeRoles("receptionist"),
    patientController.registerPatient
);

// Get all patients
router.get(
    '/',
    authorizeRoles("administrator", "receptionist", "doctor", "laboratory", "pharmacist"),
    patientController.getPatients
);

router.post(
    '/:id/visits',
    authorizeRoles("receptionist"),
    patientController.recordPatientVisit
);

router.get(
    '/:id/visits',
    authorizeRoles("administrator", "receptionist", "doctor"),
    patientController.getPatientVisits
);

// Get a specific patient
router.get(
    '/:id',
    authorizeRoles("administrator", "receptionist", "doctor", "laboratory", "pharmacist"),
    patientController.getPatient
);

// Update patient information
router.put(
    '/:id',
    authorizeRoles("receptionist"),
    patientController.updatePatient
);

router.delete(
    '/:id',
    authorizeRoles("administrator"),
    patientController.deletePatient
);

module.exports = router;