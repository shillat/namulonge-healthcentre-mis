const auditLogService = require("../services/auditLogService");

const isValidDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
};

const getAuditLogs = async (req, res) => {
    const { startDate, endDate } = req.query;
    const staffId = req.query.staffId ? Number(req.query.staffId) : null;
    const role = req.query.role || null;
    const category = req.query.activityType || null;
    const module = req.query.module || null;
    const outcome = req.query.status || null;
    const search = typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 120)
        : "";

    if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
        return res.status(400).json({
            message: "Provide a valid reporting start date and end date."
        });
    }
    if (staffId !== null && (!Number.isSafeInteger(staffId) || staffId < 1)) {
        return res.status(400).json({ message: "Select a valid staff member." });
    }
    if (role && !["administrator", "receptionist", "doctor", "laboratory", "pharmacist"].includes(role.toLowerCase())) {
        return res.status(400).json({ message: "Select a valid staff role." });
    }
    if (category && !["login", "session", "activity", "security"].includes(category)) {
        return res.status(400).json({ message: "Select a valid activity type." });
    }
    if (module && ![
        "Security",
        "Security & Activity Log",
        "Patients",
        "Consultations",
        "Laboratory Requests",
        "Laboratory Results",
        "Medicines",
        "Prescriptions",
        "Prescription Details",
        "Dispensing",
        "Staff Management",
        "User Accounts",
        "Performance Reports"
    ].includes(module)) {
        return res.status(400).json({ message: "Select a valid module." });
    }
    if (outcome && !["Successful", "Failed"].includes(outcome)) {
        return res.status(400).json({ message: "Select a valid login status." });
    }

    try {
        const report = await auditLogService.getAuditReport({
            startDate,
            endDate,
            staffId,
            role,
            category,
            module,
            outcome,
            search
        });
        res.status(200).json({ data: report });
    } catch (error) {
        console.error("Audit log retrieval error:", error.message);
        res.status(500).json({ message: "Unable to retrieve security and activity logs." });
    }
};

module.exports = { getAuditLogs };
