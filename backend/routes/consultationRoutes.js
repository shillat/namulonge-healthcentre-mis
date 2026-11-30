const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const express = require('express');

const router = express.Router();

const consultationController = require('../controllers/consultationController');

router.use(authenticateToken);

// Record a new consultation
router.post(
    '/',
    authorizeRoles("doctor"),
    consultationController.createConsultation
);

// Get all consultations
router.get(
    '/',
    authorizeRoles("administrator", "doctor"),
    consultationController.getConsultations
);

// Get consultations for a specific patient
router.get(
    '/patient/:patientId',
    authorizeRoles("administrator", "doctor"),
    consultationController.getPatientConsultations
);

// Get a specific consultation
router.get(
    '/:id',
    authorizeRoles("administrator", "doctor"),
    consultationController.getConsultation
);

// Update a consultation
router.put(
    '/:id',
    authorizeRoles("doctor"),
    consultationController.updateConsultation
);

module.exports = router;