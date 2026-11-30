const dispensingModel = require("../models/dispensingModel");

const normalizeDispensing = (body) => {
    const data = body || {};
    const prescriptionId = Number(data.prescription_id);
    const prescriptionDetailId = Number(data.prescription_detail_id);
    const medicineId = Number(data.medicine_id);
    const staffId = Number(data.staff_id);
    const quantityDispensed = Number(data.quantity_dispensed);
    const dispensingDate = data.dispensing_date || new Date().toISOString().slice(0, 10);
    const parsedDate = new Date(`${dispensingDate}T00:00:00Z`);

    if (![prescriptionId, prescriptionDetailId, medicineId, staffId, quantityDispensed]
        .every(value => Number.isSafeInteger(value) && value > 0) ||
        typeof dispensingDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dispensingDate) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== dispensingDate) {
        return null;
    }

    return {
        prescription_id: prescriptionId,
        prescription_detail_id: prescriptionDetailId,
        medicine_id: medicineId,
        staff_id: staffId,
        quantity_dispensed: quantityDispensed,
        dispensing_date: dispensingDate
    };
};

const respondWithDispensingError = (res, error, action) => {
    console.error(`Dispensing ${action} error:`, error.message);
    const validationCodes = [
        "23503",
        "INVALID_PRESCRIPTION_MEDICINE",
        "PRESCRIPTION_ALREADY_DISPENSED",
        "DISPENSING_QUANTITY_EXCEEDS_REMAINING",
        "INSUFFICIENT_MEDICINE_STOCK"
    ];
    res.status(validationCodes.includes(error.code) ? 400 : 500).json({
        message: validationCodes.includes(error.code)
            ? error.message
            : `Failed to ${action} dispensing record`
    });
};

// Add dispensing record
const addDispensing = async (req, res) => {
    const data = normalizeDispensing(req.body);
    if (!data) {
        return res.status(400).json({
            message: "Select a prescription and its prescribed medicine, enter a valid pharmacist, quantity and date."
        });
    }

    try {
        const dispensing = await dispensingModel.addDispensing(data);
        res.status(201).json({
            message: "Dispensing record added successfully",
            data: dispensing
        });
    } catch (error) {
        respondWithDispensingError(res, error, "add");
    }
};

// Get all dispensing records
const getAllDispensing = async (req, res) => {
    try {
        const dispensing = await dispensingModel.getAllDispensing();
        res.status(200).json({
            message: "Dispensing records retrieved successfully",
            data: dispensing
        });
    } catch (error) {
        console.error("Dispensing retrieval error:", error.message);
        res.status(500).json({
            message: "Failed to retrieve dispensing records"
        });
    }
};

// Get dispensing record by ID
const getDispensingById = async (req, res) => {
    try {
        const dispensing = await dispensingModel.getDispensingRecordById(req.params.id);
        if (!dispensing) {
            return res.status(404).json({
                message: "Dispensing record not found"
            });
        }
        res.status(200).json({
            message: "Dispensing record retrieved successfully",
            data: dispensing
        });
    } catch (error) {
        console.error("Dispensing retrieval error:", error.message);
        res.status(500).json({
            message: "Failed to retrieve dispensing record"
        });
    }
};

// Update dispensing record
const updateDispensing = async (req, res) => {
    const data = normalizeDispensing(req.body);
    if (!data) {
        return res.status(400).json({
            message: "Select a prescription and its prescribed medicine, enter a valid pharmacist, quantity and date."
        });
    }

    try {
        const dispensing = await dispensingModel.updateDispensing(req.params.id, data);
        if (!dispensing) {
            return res.status(404).json({
                message: "Dispensing record not found"
            });
        }
        res.status(200).json({
            message: "Dispensing record updated successfully",
            data: dispensing
        });
    } catch (error) {
        respondWithDispensingError(res, error, "update");
    }
};

// Delete dispensing record
const deleteDispensing = async (req, res) => {
    try {
        const dispensing = await dispensingModel.deleteDispensing(req.params.id);
        if (!dispensing) {
            return res.status(404).json({
                message: "Dispensing record not found"
            });
        }
        res.status(200).json({
            message: "Dispensing record deleted successfully",
            data: dispensing
        });
    } catch (error) {
        respondWithDispensingError(res, error, "delete");
    }
};

module.exports = {
    addDispensing,
    getAllDispensing,
    getDispensingById,
    updateDispensing,
    deleteDispensing
};
