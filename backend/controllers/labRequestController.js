const labRequestModel = require('../models/labRequestModel');

// Create laboratory request
const createLabRequest = async (req, res) => {
    const request = req.body || {};
    const patientId = Number(request.patient_id);
    const staffId = Number(request.staff_id);
    const visitId = request.visit_id == null || request.visit_id === ""
        ? null
        : Number(request.visit_id);

    if (!Number.isInteger(patientId) || patientId < 1 ||
        !Number.isInteger(staffId) || staffId < 1 ||
        (visitId !== null && (!Number.isInteger(visitId) || visitId < 1)) ||
        typeof request.test_name !== "string" || !request.test_name.trim()) {
        return res.status(400).json({
            message: "Select a registered patient and requesting doctor, then enter the requested investigation."
        });
    }

    try {
        const createdRequest = await labRequestModel.createLabRequest({
            ...request,
            patient_id: patientId,
            visit_id: visitId,
            staff_id: staffId,
            test_name: request.test_name.trim()
        });

        res.status(201).json({
            message: 'Laboratory request created successfully',
            data: createdRequest
        });

    } catch (error) {
        console.error("Laboratory request creation error:", error.message);

        res.status(["23503", "INVALID_PATIENT_VISIT"].includes(error.code) ? 400 : 500).json({
            message: error.code === "INVALID_PATIENT_VISIT"
                ? error.message
                : error.code === "23503"
                ? "The selected patient or doctor no longer exists."
                : 'Failed to create laboratory request'
        });
    }
};

// Get all laboratory requests
const getLabRequests = async (req, res) => {
    try {
        const requests = await labRequestModel.getAllLabRequests();

        res.status(200).json({
            data: requests
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve laboratory requests'
        });
    }
};

// Get laboratory request by ID
const getLabRequest = async (req, res) => {
    try {
        const request = await labRequestModel.getLabRequestById(
            req.params.id
        );

        if (!request) {
            return res.status(404).json({
                message: 'Laboratory request not found'
            });
        }

        res.status(200).json({
            data: request
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve laboratory request'
        });
    }
};

// Get requests by consultation
const getConsultationLabRequests = async (req, res) => {
    try {
        const requests =
            await labRequestModel.getLabRequestsByConsultation(
                req.params.consultationId
            );

        res.status(200).json({
            data: requests
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve consultation laboratory requests'
        });
    }
};

module.exports = {
    createLabRequest,
    getLabRequests,
    getLabRequest,
    getConsultationLabRequests
};