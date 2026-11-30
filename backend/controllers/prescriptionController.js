const prescriptionModel = require("../models/prescriptionModel");

const validatePrescription = (body) => {
    const data = body || {};
    const consultationId = Number(data.consultation_id);
    const staffId = Number(data.staff_id);
    const prescriptionDate = new Date(data.prescription_date);

    if (!data.consultation_id || !Number.isInteger(consultationId) || consultationId < 1) {
        return "Select a valid consultation.";
    }
    if (!data.staff_id || !Number.isInteger(staffId) || staffId < 1) {
        return "The consultation must have an attending doctor.";
    }
    if (!data.prescription_date || Number.isNaN(prescriptionDate.getTime())) {
        return "Enter a valid prescription date.";
    }
    if (data.details !== undefined) {
        if (!Array.isArray(data.details) || data.details.length === 0) {
            return "Add at least one prescribed medicine.";
        }

        for (const detail of data.details) {
            if (!detail || typeof detail !== "object") {
                return "Enter valid medicine details.";
            }
            const medicineId = Number(detail.medicine_id);
            const quantity = Number(detail.quantity);
            if (!Number.isInteger(medicineId) || medicineId < 1 ||
                !Number.isInteger(quantity) || quantity < 1 ||
                !["dosage", "frequency", "duration"].every(field =>
                    typeof detail[field] === "string" && detail[field].trim()
                )) {
                return "Enter a medicine, dosage, frequency, duration and valid quantity.";
            }
        }
    }

    return null;
};

// Add prescription
const addPrescription = async (req, res) => {
    const validationError = validatePrescription(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const prescription = await prescriptionModel.addPrescription({
            ...req.body,
            consultation_id: Number(req.body.consultation_id),
            staff_id: Number(req.body.staff_id),
            prescription_date: new Date(req.body.prescription_date).toISOString().slice(0, 10),
            details: req.body.details?.map(detail => ({
                ...detail,
                medicine_id: Number(detail.medicine_id),
                quantity: Number(detail.quantity)
            }))
        });

        res.status(201).json({
            message: "Prescription added successfully",
            data: prescription
        });

    } catch (error) {
        console.error("Prescription creation error:", error.message);
        res.status(error.code === "23503" ? 400 : 500).json({
            message: error.code === "23503"
                ? "The selected consultation, doctor or medicine no longer exists."
                : "Failed to add prescription"
        });
    }
};

// Get all prescriptions
const getAllPrescriptions = async (req, res) => {
    try {
        const prescriptions = await prescriptionModel.getAllPrescriptions();

        res.status(200).json({
            message: "Prescriptions retrieved successfully",
            data: prescriptions
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve prescriptions"
        });
    }
};

// Get prescription by ID
const getPrescriptionById = async (req, res) => {
    try {
        const prescription = await prescriptionModel.getPrescriptionById(req.params.id);

        if (!prescription) {
            return res.status(404).json({
                message: "Prescription not found"
            });
        }

        res.status(200).json({
            message: "Prescription retrieved successfully",
            data: prescription
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve prescription"
        });
    }
};

// Update prescription
const updatePrescription = async (req, res) => {
    try {
        const prescription = await prescriptionModel.updatePrescription(
            req.params.id,
            req.body
        );

        if (!prescription) {
            return res.status(404).json({
                message: "Prescription not found"
            });
        }

        res.status(200).json({
            message: "Prescription updated successfully",
            data: prescription
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to update prescription"
        });
    }
};

// Delete prescription
const deletePrescription = async (req, res) => {
    try {
        const prescription = await prescriptionModel.deletePrescription(req.params.id);

        if (!prescription) {
            return res.status(404).json({
                message: "Prescription not found"
            });
        }

        res.status(200).json({
            message: "Prescription deleted successfully",
            data: prescription
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to delete prescription"
        });
    }
};

module.exports = {
    addPrescription,
    getAllPrescriptions,
    getPrescriptionById,
    updatePrescription,
    deletePrescription
};