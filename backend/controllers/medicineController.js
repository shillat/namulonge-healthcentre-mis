const medicineModel = require("../models/medicineModel");

const normalizeMedicine = (body, isNew = false) => {
    const rawQuantity = body?.quantity_in_stock;
    if (rawQuantity === null ||
        (typeof rawQuantity === "string" && rawQuantity.trim() === "")) {
        return null;
    }

    const quantity = rawQuantity === undefined
        ? (isNew ? 0 : null)
        : Number(rawQuantity);

    if (quantity !== null &&
        (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 2147483647)) {
        return null;
    }

    return {
        ...body,
        quantity_in_stock: quantity
    };
};

// Add medicine
const addMedicine = async (req, res) => {
    const data = normalizeMedicine(req.body, true);
    if (!data) {
        return res.status(400).json({
            message: "Available quantity must be a whole number from 0 to 2,147,483,647."
        });
    }

    try {
        const medicine = await medicineModel.addMedicine(data);

        res.status(201).json({
            message: "Medicine added successfully",
            data: medicine
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to add medicine"
        });
    }
};

// Get all medicines
const getAllMedicines = async (req, res) => {
    try {
        const medicines = await medicineModel.getAllMedicines();

        res.status(200).json({
            message: "Medicines retrieved successfully",
            data: medicines
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve medicines"
        });
    }
};

// Get medicine by ID
const getMedicineById = async (req, res) => {
    try {
        const medicine = await medicineModel.getMedicineById(req.params.id);

        if (!medicine) {
            return res.status(404).json({
                message: "Medicine not found"
            });
        }

        res.status(200).json({
            message: "Medicine retrieved successfully",
            data: medicine
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve medicine"
        });
    }
};

// Update medicine
const updateMedicine = async (req, res) => {
    const data = normalizeMedicine(req.body);
    if (!data) {
        return res.status(400).json({
            message: "Available quantity must be a whole number from 0 to 2,147,483,647."
        });
    }

    try {
        const medicine = await medicineModel.updateMedicine(
            req.params.id,
            data
        );

        if (!medicine) {
            return res.status(404).json({
                message: "Medicine not found"
            });
        }

        res.status(200).json({
            message: "Medicine updated successfully",
            data: medicine
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to update medicine"
        });
    }
};

// Delete medicine
const deleteMedicine = async (req, res) => {
    try {
        const medicine = await medicineModel.deleteMedicine(req.params.id);

        if (!medicine) {
            return res.status(404).json({
                message: "Medicine not found"
            });
        }

        res.status(200).json({
            message: "Medicine deleted successfully",
            data: medicine
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to delete medicine"
        });
    }
};

module.exports = {
    addMedicine,
    getAllMedicines,
    getMedicineById,
    updateMedicine,
    deleteMedicine
};