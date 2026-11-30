const express = require('express');

const router = express.Router();

const labRequestController = require('../controllers/labRequestController');
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Create laboratory request
router.post(
    '/',
    authorizeRoles("doctor"),
    labRequestController.createLabRequest
);

// Get all laboratory requests
router.get(
    '/',
    authorizeRoles("administrator", "doctor", "laboratory"),
    labRequestController.getLabRequests
);

// Get requests for a specific consultation
router.get(
    '/consultation/:consultationId',
    authorizeRoles("administrator", "doctor", "laboratory"),
    labRequestController.getConsultationLabRequests
);

// Get a specific laboratory request
router.get(
    '/:id',
    authorizeRoles("administrator", "doctor", "laboratory"),
    labRequestController.getLabRequest
);

module.exports = router;