const db = require('../config/db');

const ensurePatientVisits = async () => {
    await db.query(`
        ALTER TABLE patients
            ADD COLUMN IF NOT EXISTS registration_date timestamp without time zone
            DEFAULT CURRENT_TIMESTAMP
    `);
    await db.query(`
        ALTER TABLE patients
            ALTER COLUMN registration_date SET DEFAULT CURRENT_TIMESTAMP
    `);
    await db.query(`
        UPDATE patients
        SET registration_date = CURRENT_TIMESTAMP
        WHERE registration_date IS NULL
    `);
    await db.query(`
        CREATE TABLE IF NOT EXISTS patient_visits (
            visit_id serial PRIMARY KEY,
            patient_id integer NOT NULL REFERENCES patients(patient_id),
            weight_kg numeric(6, 2),
            visit_date timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);
    await db.query(`
        CREATE INDEX IF NOT EXISTS patient_visits_patient_date_idx
        ON patient_visits (patient_id, visit_date DESC, visit_id DESC)
    `);
};

// Register a new patient
const createPatient = async (patient) => {
    const {
        patient_name,
        age,
        gender,
        address,
        contact,
        next_of_kin,
        next_of_kin_relationship,
        next_of_kin_contact,
        weight_kg
    } = patient;

    const client = await db.connect();
    try {
        await client.query("BEGIN");
        const result = await client.query(`
            INSERT INTO patients (
                patient_name,
                age,
                gender,
                address,
                contact,
                next_of_kin,
                next_of_kin_relationship,
                next_of_kin_contact,
                registration_date
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
            RETURNING *;
        `, [
            patient_name,
            age,
            gender,
            address,
            contact,
            next_of_kin,
            next_of_kin_relationship,
            next_of_kin_contact
        ]);
        const createdPatient = result.rows[0];
        await client.query(
            `INSERT INTO patient_visits (patient_id, weight_kg)
             VALUES ($1, $2)`,
            [createdPatient.patient_id, weight_kg ?? null]
        );
        await client.query("COMMIT");
        return createdPatient;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const createPatientVisit = async (patientId, weightKg) => {
    const result = await db.query(`
        INSERT INTO patient_visits (patient_id, weight_kg)
        VALUES ($1, $2)
        RETURNING *
    `, [patientId, weightKg]);
    return result.rows[0];
};

const getPatientVisits = async (patientId) => {
    const result = await db.query(`
        SELECT visit_id, patient_id, weight_kg, visit_date
        FROM patient_visits
        WHERE patient_id = $1
        ORDER BY visit_date DESC, visit_id DESC
    `, [patientId]);
    return result.rows;
};

// Get all patients
const getAllPatients = async () => {
    const result = await db.query(
        `SELECT patients.patient_id,
                patients.patient_name,
                patients.age,
                patients.gender,
                patients.address,
                patients.contact,
                patients.next_of_kin,
                patients.next_of_kin_relationship,
                patients.next_of_kin_contact,
                patients.registration_date,
                latest_visit.weight_kg AS visit_weight_kg,
                latest_visit.visit_date AS latest_visit_date
         FROM patients
         LEFT JOIN LATERAL (
            SELECT patient_visits.weight_kg, patient_visits.visit_date
            FROM patient_visits
            WHERE patient_visits.patient_id = patients.patient_id
            ORDER BY patient_visits.visit_date DESC, patient_visits.visit_id DESC
            LIMIT 1
         ) AS latest_visit ON true
         ORDER BY patients.registration_date DESC NULLS LAST,
                  patients.patient_id DESC`
    );

    return result.rows;
};

// Get patient by ID
const getPatientById = async (patientId) => {
    const result = await db.query(
        `SELECT patients.patient_id,
                patients.patient_name,
                patients.age,
                patients.gender,
                patients.address,
                patients.contact,
                patients.next_of_kin,
                patients.next_of_kin_relationship,
                patients.next_of_kin_contact,
                patients.registration_date,
                latest_visit.weight_kg AS visit_weight_kg,
                latest_visit.visit_date AS latest_visit_date
         FROM patients
         LEFT JOIN LATERAL (
            SELECT patient_visits.weight_kg, patient_visits.visit_date
            FROM patient_visits
            WHERE patient_visits.patient_id = patients.patient_id
            ORDER BY patient_visits.visit_date DESC, patient_visits.visit_id DESC
            LIMIT 1
         ) AS latest_visit ON true
         WHERE patients.patient_id = $1`,
        [patientId]
    );

    return result.rows[0];
};

// Update patient information
const updatePatient = async (patientId, patient) => {
    const {
        patient_name,
        age,
        gender,
        address,
        contact,
        next_of_kin,
        next_of_kin_relationship,
        next_of_kin_contact
    } = patient;

    const query = `
        UPDATE patients
        SET
            patient_name = $1,
            age = $2,
            gender = $3,
            address = $4,
            contact = $5,
            next_of_kin = $6,
            next_of_kin_relationship = $7,
            next_of_kin_contact = $8
        WHERE patient_id = $9
        RETURNING *;
    `;

    const values = [
        patient_name,
        age,
        gender,
        address,
        contact,
        next_of_kin,
        next_of_kin_relationship,
        next_of_kin_contact,
        patientId
    ];

    const result = await db.query(query, values);
    return result.rows[0];
};

const deletePatient = async (patientId) => {
    const client = await db.connect();
    try {
        await client.query("BEGIN");
        const existing = await client.query(
            "SELECT patient_id, patient_name FROM patients WHERE patient_id = $1 FOR UPDATE",
            [patientId]
        );
        if (existing.rowCount === 0) {
            await client.query("COMMIT");
            return undefined;
        }

        const clinicalRecords = await client.query(`
            SELECT
                EXISTS (
                    SELECT 1 FROM consultations WHERE patient_id = $1
                ) OR EXISTS (
                    SELECT 1 FROM lab_requests WHERE patient_id = $1
                ) AS has_clinical_records
        `, [patientId]);
        if (clinicalRecords.rows[0].has_clinical_records) {
            const error = new Error(
                "This patient has linked clinical records and cannot be deleted."
            );
            error.code = "PATIENT_HAS_CLINICAL_RECORDS";
            throw error;
        }

        await client.query(
            "DELETE FROM patient_visits WHERE patient_id = $1",
            [patientId]
        );
        const result = await client.query(
            `DELETE FROM patients
             WHERE patient_id = $1
             RETURNING patient_id, patient_name`,
            [patientId]
        );
        await client.query("COMMIT");
        return result.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    ensurePatientVisits,
    createPatient,
    createPatientVisit,
    getPatientVisits,
    getAllPatients,
    getPatientById,
    updatePatient,
    deletePatient
};