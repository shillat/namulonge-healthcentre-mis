const db = require("../config/db");

const ensureIndependentPatientRequests = async () => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");
        await client.query(`
            ALTER TABLE lab_requests
                ADD COLUMN IF NOT EXISTS patient_id integer,
                ADD COLUMN IF NOT EXISTS visit_id integer,
                ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'Pending'
        `);
        await client.query(`
            ALTER TABLE lab_requests
                ALTER COLUMN consultation_id DROP NOT NULL
        `);
        await client.query(`
            UPDATE lab_requests AS request
            SET patient_id = consultation.patient_id
            FROM consultations AS consultation
            WHERE request.consultation_id = consultation.consultation_id
              AND request.patient_id IS NULL
        `);

        const nullPatients = await client.query(
            "SELECT count(*)::int AS count FROM lab_requests WHERE patient_id IS NULL"
        );
        if (nullPatients.rows[0].count > 0) {
            throw new Error(
                "Some existing laboratory requests cannot be linked to a patient; resolve those records before applying the migration."
            );
        }

        await client.query(`
            ALTER TABLE lab_requests
                ALTER COLUMN patient_id SET NOT NULL
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'lab_requests_patient_id_fkey'
                      AND conrelid = 'lab_requests'::regclass
                ) THEN
                    ALTER TABLE lab_requests
                        ADD CONSTRAINT lab_requests_patient_id_fkey
                        FOREIGN KEY (patient_id) REFERENCES patients(patient_id);
                END IF;
            END
            $$
        `);
        await client.query(`
            UPDATE lab_requests AS request
            SET visit_id = consultation.visit_id
            FROM consultations AS consultation
            WHERE request.consultation_id = consultation.consultation_id
              AND request.visit_id IS NULL
              AND consultation.visit_id IS NOT NULL
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'lab_requests_visit_id_fkey'
                      AND conrelid = 'lab_requests'::regclass
                ) THEN
                    ALTER TABLE lab_requests
                        ADD CONSTRAINT lab_requests_visit_id_fkey
                        FOREIGN KEY (visit_id) REFERENCES patient_visits(visit_id);
                END IF;
            END
            $$
        `);
        await client.query(`
            UPDATE lab_requests AS request
            SET status = 'Completed'
            WHERE EXISTS (
                SELECT 1
                FROM lab_result AS result
                WHERE result.request_id = request.request_id
            )
        `);
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Create laboratory request
const createLabRequest = async (request) => {
    const {
        patient_id,
        consultation_id = null,
        visit_id = null,
        staff_id,
        test_name
    } = request;

    if (visit_id != null) {
        const visit = await db.query(
            "SELECT visit_id FROM patient_visits WHERE visit_id = $1 AND patient_id = $2",
            [visit_id, patient_id]
        );
        if (visit.rows.length === 0) {
            const error = new Error("The selected visit does not belong to this patient.");
            error.code = "INVALID_PATIENT_VISIT";
            throw error;
        }
    }

    const query = `
        INSERT INTO lab_requests (
            patient_id,
            consultation_id,
            visit_id,
            requested_by,
            test_name,
            request_date,
            status
        )
        VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, 'Pending')
        RETURNING request_id, patient_id, consultation_id, visit_id,
                  requested_by AS staff_id, test_name, request_date, status;
    `;

    const values = [
        patient_id,
        consultation_id,
        visit_id,
        staff_id,
        test_name
    ];

    const result = await db.query(query, values);

    return result.rows[0];
};

// Get all laboratory requests with patient and doctor names
const getAllLabRequests = async () => {
    const result = await db.query(`
        SELECT lab_requests.request_id,
               lab_requests.patient_id,
               lab_requests.consultation_id,
               lab_requests.visit_id,
               lab_requests.requested_by AS staff_id,
               lab_requests.test_name,
               lab_requests.request_date,
               lab_requests.status,
               patients.patient_name,
               staff.staff_name AS doctor_name
        FROM lab_requests
        LEFT JOIN patients
            ON patients.patient_id = lab_requests.patient_id
        LEFT JOIN staff
            ON staff.staff_id = lab_requests.requested_by
        ORDER BY lab_requests.request_id DESC
    `);

    return result.rows;
};

// Get laboratory request by ID
const getLabRequestById = async (requestId) => {
    const result = await db.query(
        `SELECT lab_requests.request_id, lab_requests.patient_id,
                lab_requests.consultation_id, lab_requests.visit_id,
                lab_requests.requested_by AS staff_id,
                lab_requests.test_name, lab_requests.request_date,
                lab_requests.status, patients.patient_name,
                staff.staff_name AS doctor_name
         FROM lab_requests
         LEFT JOIN patients ON patients.patient_id = lab_requests.patient_id
         LEFT JOIN staff ON staff.staff_id = lab_requests.requested_by
         WHERE lab_requests.request_id = $1`,
        [requestId]
    );

    return result.rows[0];
};

// Get laboratory requests by consultation
const getLabRequestsByConsultation = async (consultationId) => {
    const result = await db.query(
        `SELECT request_id, patient_id, consultation_id, visit_id,
                requested_by AS staff_id, test_name, request_date, status
         FROM lab_requests
         WHERE consultation_id = $1
         ORDER BY request_date DESC`,
        [consultationId]
    );

    return result.rows;
};

module.exports = {
    ensureIndependentPatientRequests,
    createLabRequest,
    getAllLabRequests,
    getLabRequestById,
    getLabRequestsByConsultation
};