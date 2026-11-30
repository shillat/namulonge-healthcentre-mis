const patientModel = require('../models/patientModel');

const withRegistrationDate = patient => ({
    ...patient,
    registration_date: patient.registration_date ?? null
});

const isValidWeight = weight =>
    typeof weight === "number" && Number.isFinite(weight) &&
    weight > 0 && weight <= 1000;

// Register patient
const registerPatient = async (req, res) => {
    const weight = req.body?.weight_kg;
    if (weight !== undefined && weight !== null && weight !== "" &&
        !isValidWeight(Number(weight))) {
        return res.status(400).json({
            message: 'Enter a valid patient weight in kilograms.'
        });
    }

    try {
        const patient = await patientModel.createPatient({
            ...req.body,
            weight_kg: weight === undefined || weight === null || weight === ""
                ? null
                : Number(weight)
        });

        res.status(201).json({
            message: 'Patient registered successfully',
            data: withRegistrationDate(patient)
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to register patient'
        });
    }
};

const recordPatientVisit = async (req, res) => {
    const patientId = Number(req.params.id);
    const weight = Number(req.body?.weight_kg);
    if (!Number.isInteger(patientId) || patientId < 1 || !isValidWeight(weight)) {
        return res.status(400).json({
            message: 'Select a patient and enter a valid weight in kilograms.'
        });
    }

    try {
        const patient = await patientModel.getPatientById(patientId);
        if (!patient) {
            return res.status(404).json({ message: 'Patient not found' });
        }

        const visit = await patientModel.createPatientVisit(patientId, weight);
        res.status(201).json({
            message: 'Patient visit checked in successfully',
            data: visit
        });
    } catch (error) {
        console.error("Patient check-in error:", error.message);
        res.status(500).json({ message: 'Failed to record patient visit' });
    }
};

const getPatientVisits = async (req, res) => {
    const patientId = Number(req.params.id);
    if (!Number.isInteger(patientId) || patientId < 1) {
        return res.status(400).json({ message: 'Enter a valid patient ID.' });
    }

    try {
        const visits = await patientModel.getPatientVisits(patientId);
        res.status(200).json({ data: visits });
    } catch (error) {
        console.error("Patient visit retrieval error:", error.message);
        res.status(500).json({ message: 'Failed to retrieve patient visits' });
    }
};

// Get all patients
const getPatients = async (req, res) => {
    try {
        const patients = await patientModel.getAllPatients();

        res.status(200).json({
            data: patients.map(withRegistrationDate)
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve patients'
        });
    }
};

// Get patient by ID
const getPatient = async (req, res) => {
    try {
        const patient = await patientModel.getPatientById(req.params.id);

        if (!patient) {
            return res.status(404).json({
                message: 'Patient not found'
            });
        }

        res.status(200).json({
            data: withRegistrationDate(patient)
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to retrieve patient'
        });
    }
};

// Update patient
const updatePatient = async (req, res) => {
    try {
        const patient = await patientModel.updatePatient(
            req.params.id,
            req.body
        );

        if (!patient) {
            return res.status(404).json({
                message: 'Patient not found'
            });
        }

        res.status(200).json({
            message: 'Patient updated successfully',
            data: withRegistrationDate(patient)
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: 'Failed to update patient'
        });
    }
};

const deletePatient = async (req, res) => {
    const patientId = Number(req.params.id);
    if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return res.status(400).json({ message: 'Enter a valid patient ID.' });
    }

    try {
        const patient = await patientModel.deletePatient(patientId);
        if (!patient) {
            return res.status(404).json({ message: 'Patient not found' });
        }
        res.status(200).json({
            message: 'Patient deleted successfully',
            data: patient
        });
    } catch (error) {
        console.error("Patient deletion error:", error.message);
        if (error.code === "PATIENT_HAS_CLINICAL_RECORDS" || error.code === "23503") {
            return res.status(409).json({
                message: error.message ||
                    'This patient has linked clinical records and cannot be deleted.'
            });
        }
        res.status(500).json({ message: 'Failed to delete patient' });
    }
};

module.exports = {
    registerPatient,
    recordPatientVisit,
    getPatientVisits,
    getPatients,
    getPatient,
    updatePatient,
    deletePatient
};