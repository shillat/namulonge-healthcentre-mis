const express = require("express");
const cors = require("cors");
require("dotenv").config();

const {
    authenticateToken
} = require("./middleware/authMiddleware");
const {
    auditApiActivity,
    ensureAuditLogSchema
} = require("./services/auditLogService");

const app = express();
const staffModel = require("./models/staffModel");
const labRequestModel = require("./models/labRequestModel");
const medicineModel = require("./models/medicineModel");
const prescriptionDetailModel = require("./models/prescriptionDetailModel");
const prescriptionModel = require("./models/prescriptionModel");
const patientModel = require("./models/patientModel");
const consultationModel = require("./models/consultationModel");
const dispensingModel = require("./models/dispensingModel");

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api", auditApiActivity);


// Public authentication route
const authRoutes = require("./routes/authRoutes");

app.use("/api/auth", authRoutes);


// Require authentication for the remaining API routes
app.use("/api", authenticateToken);


// Patient routes
const patientRoutes = require("./routes/patientRoutes");
app.use("/api/patients", patientRoutes);


// Consultation routes
const consultationRoutes = require("./routes/consultationRoutes");
app.use("/api/consultations", consultationRoutes);


// Lab request routes
const labRequestRoutes = require("./routes/labRequestRoutes");
app.use("/api/lab-requests", labRequestRoutes);


// Lab result routes
const labResultRoutes = require("./routes/labResultRoutes");
app.use("/api/lab-results", labResultRoutes);


// Medicine routes
const medicineRoutes = require("./routes/medicineRoutes");
app.use("/api/medicines", medicineRoutes);


// Prescription routes
const prescriptionRoutes = require("./routes/prescriptionRoutes");
app.use("/api/prescriptions", prescriptionRoutes);


// Prescription detail routes
const prescriptionDetailRoutes = require("./routes/prescriptionDetailRoutes");
app.use("/api/prescription-details", prescriptionDetailRoutes);


// Dispensing routes
const dispensingRoutes = require("./routes/dispensingRoutes");
app.use("/api/dispensing", dispensingRoutes);


// User account routes
const userAccountRoutes = require("./routes/userAccountRoutes");
app.use("/api/user-accounts", userAccountRoutes);


// Staff routes
const staffRoutes = require("./routes/staffRoutes");
app.use("/api/staff", staffRoutes);

// Administrator performance reporting
const performanceReportRoutes = require("./routes/performanceReportRoutes");
app.use("/api/performance-reports", performanceReportRoutes);

// Administrator-only, read-only security and activity logs
const auditLogRoutes = require("./routes/auditLogRoutes");
app.use("/api/audit-logs", auditLogRoutes);

// Test route
app.get("/", (req, res) => {
    res.json({
        message: "Namulonge Health Centre III MIS API is running"
    });
});


// Server port
const PORT = process.env.PORT || 5000;


// Start serving only after the idempotent placeholder doctor records exist.
const startServer = async () => {
    try {
        await ensureAuditLogSchema();
        await staffModel.ensurePlaceholderDoctors();
        await patientModel.ensurePatientVisits();
        await consultationModel.ensureConsultationVisitFields();
        await labRequestModel.ensureIndependentPatientRequests();
        await prescriptionDetailModel.ensurePrescriptionInstructions();
        await prescriptionModel.ensurePrescriptionDateTime();
        await medicineModel.ensureMedicineStockFields();
        await medicineModel.ensurePlaceholderMedicines();
        await dispensingModel.ensureDispensingFields();
    } catch (error) {
        console.error("Application database initialization failed:", error.message);
        process.exitCode = 1;
        return;
    }

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();