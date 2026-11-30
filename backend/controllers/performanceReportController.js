const performanceReportModel = require("../models/performanceReportModel");

const isValidDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
};

const getPerformanceReport = async (req, res) => {
    const { startDate, endDate } = req.query;
    const doctorId = req.query.doctorId == null || req.query.doctorId === ""
        ? null
        : Number(req.query.doctorId);

    if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
        return res.status(400).json({
            message: "Provide a valid reporting start date and end date."
        });
    }

    if (doctorId !== null && (!Number.isSafeInteger(doctorId) || doctorId < 1)) {
        return res.status(400).json({ message: "Select a valid doctor." });
    }

    try {
        const report = await performanceReportModel.getPerformanceReport(
            startDate,
            endDate,
            doctorId
        );
        res.status(200).json({ data: report });
    } catch (error) {
        console.error("Performance report retrieval error:", error.message);
        res.status(500).json({
            message: "Unable to generate the performance report."
        });
    }
};

module.exports = { getPerformanceReport };
