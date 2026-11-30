const db = require("../config/db");
const referralDataPrefix = "NHC-CONSULTATION-V1:";

const ensureConsultationVisitFields = async () => {
    await db.query(`
        ALTER TABLE consultations
            ADD COLUMN IF NOT EXISTS visit_id integer,
            ADD COLUMN IF NOT EXISTS follow_up text
    `);
    await db.query(`
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'consultations_visit_id_fkey'
                  AND conrelid = 'consultations'::regclass
            ) THEN
                ALTER TABLE consultations
                    ADD CONSTRAINT consultations_visit_id_fkey
                    FOREIGN KEY (visit_id) REFERENCES patient_visits(visit_id);
            END IF;
        END
        $$
    `);
};

// The existing consultations table has no symptoms column; retain both API fields in its text column.
const encodeReferralData = (referralInformation, symptoms) =>
    `${referralDataPrefix}${JSON.stringify({
        referral_information: referralInformation || "",
        symptoms: symptoms || ""
    })}`;

const decodeConsultation = (row) => {
    if (!row) return row;

    const { referral_info: storedReferralInfo, ...consultation } = row;
    if (!String(storedReferralInfo || "").startsWith(referralDataPrefix)) {
        return {
            ...consultation,
            referral_information: storedReferralInfo || "",
            symptoms: ""
        };
    }

    let referralData;
    try {
        referralData = JSON.parse(storedReferralInfo.slice(referralDataPrefix.length));
    } catch (error) {
        throw new Error("Consultation referral and findings data is invalid.");
    }

    if (!referralData || typeof referralData !== "object" || Array.isArray(referralData)) {
        throw new Error("Consultation referral and findings data is invalid.");
    }

    return {
        ...consultation,
        referral_information: referralData.referral_information || "",
        symptoms: referralData.symptoms || ""
    };
};

const consultationReportQuery = `
    SELECT
        c.*,
        p.patient_name,
        p.age,
        p.gender,
        p.address,
        p.contact,
        p.next_of_kin,
        p.next_of_kin_relationship,
        p.next_of_kin_contact,
        v.weight_kg AS visit_weight_kg,
        v.visit_date,
        s.staff_name AS doctor_name,
        COALESCE((
            SELECT json_agg(
                json_build_object(
                    'request_id', lr.request_id,
                    'staff_id', lr.requested_by,
                    'test_name', lr.test_name,
                    'test_date', lr.request_date,
                    'results', COALESCE((
                        SELECT json_agg(
                            json_build_object(
                                'result_id', result.result_id,
                                'staff_id', result.staff_id,
                                'result', result.result,
                                'result_date', result.result_date
                            )
                            ORDER BY result.result_id
                        )
                        FROM lab_result result
                        WHERE result.request_id = lr.request_id
                    ), '[]'::json)
                )
                ORDER BY lr.request_id
            )
            FROM lab_requests lr
            WHERE lr.patient_id = c.patient_id
              AND (
                    lr.consultation_id = c.consultation_id
                    OR (c.visit_id IS NOT NULL AND lr.visit_id = c.visit_id)
              )
        ), '[]'::json) AS laboratory_requests,
        COALESCE((
            SELECT json_agg(
                json_build_object(
                    'prescription_id', pr.prescription_id,
                    'staff_id', pr.staff_id,
                    'prescription_date', pr.prescription_date,
                    'prescription_datetime', pr.prescription_datetime,
                    'details', COALESCE((
                        SELECT json_agg(
                            json_build_object(
                                'detail_id', pd.detail_id,
                                'medicine_id', pd.medicine_id,
                                'medicine_name', med.medicine_name,
                                'dosage', pd.dosage,
                                'frequency', pd.frequency,
                                'duration', pd.duration,
                                'quantity', pd.quantity
                            )
                            ORDER BY pd.detail_id
                        )
                        FROM prescription_detail pd
                        LEFT JOIN medicine med ON med.medicine_id = pd.medicine_id
                        WHERE pd.prescription_id = pr.prescription_id
                    ), '[]'::json)
                )
                ORDER BY pr.prescription_id
            )
            FROM prescription pr
            WHERE pr.consultation_id = c.consultation_id
        ), '[]'::json) AS prescriptions
    FROM consultations c
    LEFT JOIN patients p ON p.patient_id = c.patient_id
    LEFT JOIN staff s ON s.staff_id = c.staff_id
    LEFT JOIN patient_visits v ON v.visit_id = c.visit_id
`;

const assertVisitBelongsToPatient = async (client, visitId, patientId) => {
    if (visitId == null) return;
    const result = await client.query(
        "SELECT visit_id FROM patient_visits WHERE visit_id = $1 AND patient_id = $2",
        [visitId, patientId]
    );
    if (result.rows.length === 0) {
        const error = new Error("The selected visit does not belong to this patient.");
        error.code = "INVALID_PATIENT_VISIT";
        throw error;
    }
};

const createConsultation = async (consultation) => {
    const {
        patient_id,
        staff_id,
        consultation_date,
        reason_for_visit,
        referral_information,
        symptoms,
        diagnosis,
        treatment,
        visit_id,
        follow_up
    } = consultation;

    const client = await db.connect();
    try {
        await client.query("BEGIN");
        await assertVisitBelongsToPatient(client, visit_id, patient_id);
        const query = `
            INSERT INTO consultations (
                patient_id,
                staff_id,
                consultation_date,
                reason_for_visit,
                referral_info,
                diagnosis,
                treatment,
                visit_id,
                follow_up
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *;
        `;

        const result = await client.query(query, [
            patient_id,
            staff_id,
            consultation_date,
            reason_for_visit,
            encodeReferralData(referral_information, symptoms),
            diagnosis,
            treatment,
            visit_id ?? null,
            follow_up || null
        ]);
        await client.query("COMMIT");
        return decodeConsultation(result.rows[0]);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const getAllConsultations = async () => {
    const result = await db.query(
        `${consultationReportQuery}
         ORDER BY c.consultation_date DESC`
    );

    return result.rows.map(decodeConsultation);
};

const getConsultationById = async (consultationId) => {
    const result = await db.query(
        `${consultationReportQuery}
         WHERE c.consultation_id = $1`,
        [consultationId]
    );

    return decodeConsultation(result.rows[0]);
};

const getConsultationsByPatient = async (patientId) => {
    const result = await db.query(
        `${consultationReportQuery}
         WHERE c.patient_id = $1
         ORDER BY c.consultation_date DESC`,
        [patientId]
    );

    return result.rows.map(decodeConsultation);
};

const updateConsultation = async (consultationId, consultation) => {
    const {
        patient_id,
        staff_id,
        consultation_date,
        reason_for_visit,
        referral_information,
        symptoms,
        diagnosis,
        treatment,
        visit_id,
        follow_up
    } = consultation;

    const client = await db.connect();
    try {
        await client.query("BEGIN");
        await assertVisitBelongsToPatient(client, visit_id, patient_id);
        const query = `
            UPDATE consultations
            SET
                patient_id = $1,
                staff_id = $2,
                consultation_date = $3,
                reason_for_visit = $4,
                referral_info = $5,
                diagnosis = $6,
                treatment = $7,
                visit_id = $8,
                follow_up = $9
            WHERE consultation_id = $10
            RETURNING *;
        `;

        const result = await client.query(query, [
            patient_id,
            staff_id,
            consultation_date,
            reason_for_visit,
            encodeReferralData(referral_information, symptoms),
            diagnosis,
            treatment,
            visit_id ?? null,
            follow_up || null,
            consultationId
        ]);

        await client.query("COMMIT");
        return decodeConsultation(result.rows[0]);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    ensureConsultationVisitFields,
    createConsultation,
    getAllConsultations,
    getConsultationById,
    getConsultationsByPatient,
    updateConsultation
};
