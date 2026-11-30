const prescriptionDetailModel = require("../models/prescriptionDetailModel");

// Add prescription detail
const addPrescriptionDetail = async (req, res) => {
    try {
        const detail = await prescriptionDetailModel.addPrescriptionDetail(req.body);

        res.status(201).json({
            message: "Prescription detail added successfully",
            data: detail
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to add prescription detail"
        });
    }
};

// Get all prescription details
const getAllPrescriptionDetails = async (req, res) => {
    try {
        const details = await prescriptionDetailModel.getAllPrescriptionDetails();

        res.status(200).json({
            message: "Prescription details retrieved successfully",
            data: details
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve prescription details"
        });
    }
};

// Get prescription detail by ID
const getPrescriptionDetailById = async (req, res) => {
    try {
        const detail = await prescriptionDetailModel.getPrescriptionDetailById(
            req.params.id
        );

        if (!detail) {
            return res.status(404).json({
                message: "Prescription detail not found"
            });
        }

        res.status(200).json({
            message: "Prescription detail retrieved successfully",
            data: detail
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve prescription detail"
        });
    }
};

// Get details by prescription ID
const getDetailsByPrescriptionId = async (req, res) => {
    try {
        const details = await prescriptionDetailModel.getDetailsByPrescriptionId(
            req.params.prescriptionId
        );

        res.status(200).json({
            message: "Prescription details retrieved successfully",
            data: details
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve prescription details"
        });
    }
};

// Update prescription detail
const updatePrescriptionDetail = async (req, res) => {
    try {
        const detail = await prescriptionDetailModel.updatePrescriptionDetail(
            req.params.id,
            req.body
        );

        if (!detail) {
            return res.status(404).json({
                message: "Prescription detail not found"
            });
        }

        res.status(200).json({
            message: "Prescription detail updated successfully",
            data: detail
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to update prescription detail"
        });
    }
};

// Delete prescription detail
const deletePrescriptionDetail = async (req, res) => {
    try {
        const detail = await prescriptionDetailModel.deletePrescriptionDetail(
            req.params.id
        );

        if (!detail) {
            return res.status(404).json({
                message: "Prescription detail not found"
            });
        }

        res.status(200).json({
            message: "Prescription detail deleted successfully",
            data: detail
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to delete prescription detail"
        });
    }
};

module.exports = {
    addPrescriptionDetail,
    getAllPrescriptionDetails,
    getPrescriptionDetailById,
    getDetailsByPrescriptionId,
    updatePrescriptionDetail,
    deletePrescriptionDetail
};