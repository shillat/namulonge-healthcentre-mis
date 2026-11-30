const labResultModel = require("../models/labResultModel");

const normalizeLabResult = (body) => {
    const data = body || {};
    const requestId = Number(data.request_id);
    const staffId = Number(data.staff_id);
    const resultDate = new Date(data.result_date);

    if (!Number.isInteger(requestId) || requestId < 1 ||
        !Number.isInteger(staffId) || staffId < 1 ||
        typeof data.result !== "string" || !data.result.trim() ||
        !data.result_date || Number.isNaN(resultDate.getTime())) {
        return null;
    }

    return {
        request_id: requestId,
        staff_id: staffId,
        result: data.result.trim(),
        result_date: resultDate.toISOString().slice(0, 10)
    };
};

// Add laboratory result
const addLabResult = async (req, res) => {
    const data = normalizeLabResult(req.body);
    if (!data) {
        return res.status(400).json({
            message: "Select a valid laboratory request and staff member, then enter a result and date."
        });
    }

    try {
        const result = await labResultModel.addLabResult(data);

        res.status(201).json({
            message: "Laboratory result added successfully",
            data: result
        });

    } catch (error) {
        console.error("Laboratory result creation error:", error.message);
        res.status(error.code === "23503" ? 400 : 500).json({
            message: error.code === "23503"
                ? "The selected laboratory request or staff member no longer exists."
                : "Failed to add laboratory result"
        });
    }
};

// Get all laboratory results
const getAllLabResults = async (req, res) => {
    try {
        const results = await labResultModel.getAllLabResults();

        res.status(200).json({
            message: "Laboratory results retrieved successfully",
            data: results
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve laboratory results"
        });
    }
};

// Get laboratory result by ID
const getLabResultById = async (req, res) => {
    try {
        const result = await labResultModel.getLabResultById(req.params.id);

        if (!result) {
            return res.status(404).json({
                message: "Laboratory result not found"
            });
        }

        res.status(200).json({
            message: "Laboratory result retrieved successfully",
            data: result
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to retrieve laboratory result"
        });
    }
};

// Update laboratory result
const updateLabResult = async (req, res) => {
    const data = normalizeLabResult(req.body);
    if (!data) {
        return res.status(400).json({
            message: "Select a valid laboratory request and staff member, then enter a result and date."
        });
    }

    try {
        const result = await labResultModel.updateLabResult(
            req.params.id,
            data
        );

        if (!result) {
            return res.status(404).json({
                message: "Laboratory result not found"
            });
        }

        res.status(200).json({
            message: "Laboratory result updated successfully",
            data: result
        });

    } catch (error) {
        console.error("Laboratory result update error:", error.message);
        res.status(error.code === "23503" ? 400 : 500).json({
            message: error.code === "23503"
                ? "The selected laboratory request or staff member no longer exists."
                : "Failed to update laboratory result"
        });
    }
};

// Delete laboratory result
const deleteLabResult = async (req, res) => {
    try {
        const result = await labResultModel.deleteLabResult(req.params.id);

        if (!result) {
            return res.status(404).json({
                message: "Laboratory result not found"
            });
        }

        res.status(200).json({
            message: "Laboratory result deleted successfully",
            data: result
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to delete laboratory result"
        });
    }
};

module.exports = {
    addLabResult,
    getAllLabResults,
    getLabResultById,
    updateLabResult,
    deleteLabResult
};