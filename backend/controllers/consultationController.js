const consultationModel = require('../models/consultationModel');

const normalizeConsultationDate = (value) => {
    const text = String(value).trim();
    const localDateTime = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(text);

    if (localDateTime) {
        return `${localDateTime[1]} ${localDateTime[2]}:${localDateTime[3] || "00"}`;
    }

    return new Date(value).toISOString().slice(0, 19).replace("T", " ");
};

const validateConsultation = (body) => {
    const payload = body || {};
    const patientId = Number(payload.patient_id);
    const staffId = Number(payload.staff_id);
    const consultationDate = new Date(payload.consultation_date);
    const visitId = payload.visit_id == null || payload.visit_id === ""
        ? null
        : Number(payload.visit_id);

    if (!payload.patient_id || !Number.isInteger(patientId) || patientId < 1) {
        return "Select a valid registered patient.";
    }

    if (!payload.staff_id || !Number.isInteger(staffId) || staffId < 1) {
        return "Select a valid attending doctor.";
    }

    if (!payload.consultation_date || Number.isNaN(consultationDate.getTime())) {
        return "Enter a valid consultation date and time.";
    }
    if (visitId !== null && (!Number.isInteger(visitId) || visitId < 1)) {
        return "Select a valid patient visit.";
    }

    for (const field of ["reason_for_visit", "symptoms", "diagnosis", "treatment"]) {
        if (typeof payload[field] !== "string" || !payload[field].trim()) {
            return "Complete the complaint, clinical findings, diagnosis and treatment fields.";
        }
    }

    return null;
};

// Create consultation
const createConsultation = async (req, res) => {
    const validationError = validateConsultation(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const consultation = await consultationModel.createConsultation({
            ...req.body,
            patient_id: Number(req.body.patient_id),
            staff_id: Number(req.body.staff_id),
            consultation_date: normalizeConsultationDate(req.body.consultation_date),
            visit_id: req.body.visit_id ? Number(req.body.visit_id) : null,
            follow_up: String(req.body.follow_up || "").trim()
        });

        res.status(201).json({
            message: 'Consultation recorded successfully',
            data: consultation
        });

    } catch (error) {
        console.error("Consultation creation error:", error.message);

        res.status(["INVALID_PATIENT_VISIT", "23503"].includes(error.code) ? 400 : 500).json({
            message: error.code === "INVALID_PATIENT_VISIT"
                ? error.message
                : error.code === "23503"
                ? "The selected patient or doctor no longer exists."
                : 'Failed to record consultation'
        });
    }
};

// Get all consultations
const getConsultations = async (req, res) => {
    try {
        const consultations = await consultationModel.getAllConsultations();

        res.status(200).json({
            data: consultations
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve consultations'
        });
    }
};

// Get consultation by ID
const getConsultation = async (req, res) => {
    try {
        const consultation = await consultationModel.getConsultationById(
            req.params.id
        );

        if (!consultation) {
            return res.status(404).json({
                message: 'Consultation not found'
            });
        }

        res.status(200).json({
            data: consultation
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve consultation'
        });
    }
};

// Get consultations by patient
const getPatientConsultations = async (req, res) => {
    try {
        const consultations =
            await consultationModel.getConsultationsByPatient(
                req.params.patientId
            );

        res.status(200).json({
            data: consultations
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve patient consultations'
        });
    }
};

// Update consultation
const updateConsultation = async (req, res) => {
    const validationError = validateConsultation(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const consultation = await consultationModel.updateConsultation(
            req.params.id,
            {
                ...req.body,
                patient_id: Number(req.body.patient_id),
                staff_id: Number(req.body.staff_id),
                consultation_date: normalizeConsultationDate(req.body.consultation_date),
                visit_id: req.body.visit_id ? Number(req.body.visit_id) : null,
                follow_up: String(req.body.follow_up || "").trim()
            }
        );

        if (!consultation) {
            return res.status(404).json({
                message: 'Consultation not found'
            });
        }

        res.status(200).json({
            message: 'Consultation updated successfully',
            data: consultation
        });

    } catch (error) {
        console.error("Consultation update error:", error.message);

        res.status(["INVALID_PATIENT_VISIT", "23503"].includes(error.code) ? 400 : 500).json({
            message: error.code === "INVALID_PATIENT_VISIT"
                ? error.message
                : error.code === "23503"
                ? "The selected patient or doctor no longer exists."
                : 'Failed to update consultation'
        });
    }
};

module.exports = {
    createConsultation,
    getConsultations,
    getConsultation,
    getPatientConsultations,
    updateConsultation
};