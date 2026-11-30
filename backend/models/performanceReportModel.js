const db = require("../config/db");

const getPerformanceReport = async (startDate, endDate, doctorId) => {
    const range = [startDate, endDate];
    const doctorPlaceholder = doctorId == null ? null : 3;
    const doctorClause = doctorPlaceholder == null
        ? ""
        : `AND consultation.staff_id = $${doctorPlaceholder}`;
    const doctorValues = doctorId == null ? range : [...range, doctorId];

    const [
        summary,
        patientVisits,
        attendanceTrend,
        consultationsByDoctor,
        doctorDiagnoses,
        consultationTrend,
        facilityConsultationTrend,
        diagnoses,
        labInvestigations,
        laboratoryTrend,
        dispensedMedicines,
        dispensingTrend,
        prescriptionRecords
    ] = await Promise.all([
        db.query(`
            WITH report_visits AS (
                SELECT visit.visit_id, visit.patient_id, visit.visit_date,
                       patient.registration_date,
                       row_number() OVER (
                           PARTITION BY visit.patient_id
                           ORDER BY visit.visit_date, visit.visit_id
                       ) AS visit_number
                FROM patient_visits visit
                JOIN patients patient ON patient.patient_id = visit.patient_id
            ),
            report_requests AS (
                SELECT request.request_id,
                       EXISTS (
                           SELECT 1
                           FROM lab_result result
                           WHERE result.request_id = request.request_id
                       ) AS completed
                FROM lab_requests request
                WHERE request.request_date >= $1::date
                  AND request.request_date < ($2::date + INTERVAL '1 day')
            ),
            report_prescriptions AS (
                SELECT prescription.prescription_id,
                       EXISTS (
                           SELECT 1
                           FROM dispensing record
                           WHERE record.prescription_id = prescription.prescription_id
                             AND record.dispensing_date >= $1::date
                             AND record.dispensing_date < ($2::date + INTERVAL '1 day')
                       ) AS has_dispensing
                FROM prescription
                WHERE prescription.prescription_datetime >= $1::date
                  AND prescription.prescription_datetime < ($2::date + INTERVAL '1 day')
            )
            SELECT
                (SELECT count(*)::int
                 FROM patient_visits visit
                 WHERE visit.visit_date >= $1::date
                   AND visit.visit_date < ($2::date + INTERVAL '1 day')
                ) AS total_visits,
                (SELECT count(*)::int FROM report_visits visit
                 WHERE visit.visit_date >= $1::date
                   AND visit.visit_date < ($2::date + INTERVAL '1 day')
                   AND visit.visit_number = 1
                   AND visit.registration_date >= $1::date
                   AND visit.registration_date < ($2::date + INTERVAL '1 day')
                ) AS new_patients,
                (SELECT count(*)::int FROM report_visits visit
                 WHERE visit.visit_date >= $1::date
                   AND visit.visit_date < ($2::date + INTERVAL '1 day')
                   AND visit.visit_number > 1
                ) AS returning_visits,
                (SELECT count(*)::int FROM report_visits visit
                 WHERE visit.visit_date >= $1::date
                   AND visit.visit_date < ($2::date + INTERVAL '1 day')
                   AND visit.visit_number = 1
                   AND (visit.registration_date IS NULL
                        OR visit.registration_date < $1::date
                        OR visit.registration_date >= ($2::date + INTERVAL '1 day'))
                ) AS unclassified_first_visits,
                (SELECT count(*)::int
                 FROM patients patient
                 WHERE NOT EXISTS (
                     SELECT 1 FROM patient_visits visit
                     WHERE visit.patient_id = patient.patient_id
                 )
                ) AS patients_without_visit_records,
                (SELECT count(*)::int
                 FROM consultations consultation
                 WHERE consultation.consultation_date >= $1::date
                   AND consultation.consultation_date < ($2::date + INTERVAL '1 day')
                ) AS total_consultations,
                (SELECT count(*)::int FROM report_requests) AS total_lab_requests,
                (SELECT count(*)::int FROM report_requests WHERE completed) AS completed_lab_requests,
                (SELECT count(*)::int FROM report_requests WHERE NOT completed) AS pending_lab_requests,
                (SELECT count(*)::int
                 FROM prescription
                 WHERE prescription_datetime >= $1::date
                   AND prescription_datetime < ($2::date + INTERVAL '1 day')
                ) AS total_prescriptions,
                (SELECT count(*)::int FROM report_prescriptions WHERE has_dispensing)
                    AS prescriptions_with_dispensing,
                (SELECT count(*)::int
                 FROM dispensing record
                 WHERE record.dispensing_date >= $1::date
                   AND record.dispensing_date < ($2::date + INTERVAL '1 day')
                ) AS dispensing_records,
                (SELECT COALESCE(sum(record.quantity_dispensed), 0)::int
                 FROM dispensing record
                 WHERE record.dispensing_date >= $1::date
                   AND record.dispensing_date < ($2::date + INTERVAL '1 day')
                ) AS quantity_dispensed,
                (SELECT count(*)::int
                 FROM dispensing record
                 WHERE record.dispensing_date >= $1::date
                   AND record.dispensing_date < ($2::date + INTERVAL '1 day')
                   AND record.quantity_dispensed IS NULL
                ) AS dispensing_records_without_quantity
        `, range),
        db.query(`
            SELECT COALESCE(NULLIF(trim(patient.gender), ''), 'Not recorded') AS gender,
                   count(*)::int AS visits
            FROM patient_visits visit
            JOIN patients patient ON patient.patient_id = visit.patient_id
            WHERE visit.visit_date >= $1::date
              AND visit.visit_date < ($2::date + INTERVAL '1 day')
            GROUP BY COALESCE(NULLIF(trim(patient.gender), ''), 'Not recorded')
            ORDER BY gender
        `, range),
        db.query(`
            SELECT visit.visit_date::date::text AS report_date, count(*)::int AS visits
            FROM patient_visits visit
            WHERE visit.visit_date >= $1::date
              AND visit.visit_date < ($2::date + INTERVAL '1 day')
            GROUP BY visit.visit_date::date
            ORDER BY report_date
        `, range),
        db.query(`
            WITH consultation_counts AS (
                SELECT consultation.staff_id, count(*)::int AS consultations
                FROM consultations consultation
                WHERE consultation.consultation_date >= $1::date
                  AND consultation.consultation_date < ($2::date + INTERVAL '1 day')
                GROUP BY consultation.staff_id
            ),
            request_counts AS (
                SELECT request.requested_by AS staff_id, count(*)::int AS lab_requests
                FROM lab_requests request
                WHERE request.request_date >= $1::date
                  AND request.request_date < ($2::date + INTERVAL '1 day')
                GROUP BY request.requested_by
            )
            SELECT staff.staff_id AS doctor_id, staff.staff_name AS doctor_name,
                   COALESCE(consultation_counts.consultations, 0)::int AS consultations,
                   COALESCE(request_counts.lab_requests, 0)::int AS lab_requests
            FROM staff
            LEFT JOIN consultation_counts ON consultation_counts.staff_id = staff.staff_id
            LEFT JOIN request_counts ON request_counts.staff_id = staff.staff_id
            WHERE lower(trim(staff.role)) = 'doctor'
               OR consultation_counts.staff_id IS NOT NULL
               OR request_counts.staff_id IS NOT NULL
            ORDER BY staff.staff_name, staff.staff_id
        `, range),
        db.query(`
            SELECT consultation.staff_id AS doctor_id,
                   staff.staff_name AS doctor_name,
                   COALESCE(NULLIF(trim(consultation.diagnosis), ''), 'Not recorded') AS diagnosis,
                   count(*)::int AS consultations
            FROM consultations consultation
            LEFT JOIN staff ON staff.staff_id = consultation.staff_id
            WHERE consultation.consultation_date >= $1::date
              AND consultation.consultation_date < ($2::date + INTERVAL '1 day')
              AND NULLIF(trim(consultation.diagnosis), '') IS NOT NULL
              ${doctorClause}
            GROUP BY consultation.staff_id, staff.staff_name,
                     COALESCE(NULLIF(trim(consultation.diagnosis), ''), 'Not recorded')
            ORDER BY consultations DESC, diagnosis
        `, doctorValues),
        db.query(`
            SELECT consultation.consultation_date::date::text AS report_date,
                   count(*)::int AS consultations
            FROM consultations consultation
            WHERE consultation.consultation_date >= $1::date
              AND consultation.consultation_date < ($2::date + INTERVAL '1 day')
              ${doctorClause}
            GROUP BY consultation.consultation_date::date
            ORDER BY report_date
        `, doctorValues),
        db.query(`
            SELECT consultation.consultation_date::date::text AS report_date,
                   count(*)::int AS consultations
            FROM consultations consultation
            WHERE consultation.consultation_date >= $1::date
              AND consultation.consultation_date < ($2::date + INTERVAL '1 day')
            GROUP BY consultation.consultation_date::date
            ORDER BY report_date
        `, range),
        db.query(`
            SELECT COALESCE(NULLIF(trim(diagnosis), ''), 'Not recorded') AS diagnosis,
                   count(*)::int AS consultations
            FROM consultations
            WHERE consultation_date >= $1::date
              AND consultation_date < ($2::date + INTERVAL '1 day')
              AND NULLIF(trim(diagnosis), '') IS NOT NULL
            GROUP BY COALESCE(NULLIF(trim(diagnosis), ''), 'Not recorded')
            ORDER BY consultations DESC, diagnosis
            LIMIT 10
        `, range),
        db.query(`
            SELECT request.test_name AS investigation,
                   count(*)::int AS requests,
                   count(*) FILTER (
                       WHERE EXISTS (
                           SELECT 1 FROM lab_result result
                           WHERE result.request_id = request.request_id
                       )
                   )::int AS completed
            FROM lab_requests request
            WHERE request.request_date >= $1::date
              AND request.request_date < ($2::date + INTERVAL '1 day')
            GROUP BY request.test_name
            ORDER BY requests DESC, investigation
            LIMIT 12
        `, range),
        db.query(`
            SELECT request.request_date::date::text AS report_date,
                   count(*)::int AS requests,
                   count(*) FILTER (
                       WHERE EXISTS (
                           SELECT 1 FROM lab_result result
                           WHERE result.request_id = request.request_id
                       )
                   )::int AS completed
            FROM lab_requests request
            WHERE request.request_date >= $1::date
              AND request.request_date < ($2::date + INTERVAL '1 day')
            GROUP BY request.request_date::date
            ORDER BY report_date
        `, range),
        db.query(`
            SELECT COALESCE(medicine.medicine_name, 'Medicine not recorded') AS medicine,
                   count(*)::int AS dispensing_records,
                   COALESCE(sum(record.quantity_dispensed), 0)::int AS quantity_dispensed
            FROM dispensing record
            LEFT JOIN medicine ON medicine.medicine_id = record.medicine_id
            WHERE record.dispensing_date >= $1::date
              AND record.dispensing_date < ($2::date + INTERVAL '1 day')
            GROUP BY COALESCE(medicine.medicine_name, 'Medicine not recorded')
            ORDER BY quantity_dispensed DESC, dispensing_records DESC, medicine
            LIMIT 10
        `, range),
        db.query(`
            SELECT record.dispensing_date::date::text AS report_date,
                   count(*)::int AS dispensing_records,
                   COALESCE(sum(record.quantity_dispensed), 0)::int AS quantity_dispensed
            FROM dispensing record
            WHERE record.dispensing_date >= $1::date
              AND record.dispensing_date < ($2::date + INTERVAL '1 day')
            GROUP BY record.dispensing_date::date
            ORDER BY report_date
        `, range),
        db.query(`
            SELECT prescription.prescription_id,
                   prescription.prescription_datetime,
                   consultation.patient_id,
                   patient.patient_name,
                   staff.staff_name AS doctor_name,
                   COALESCE(
                       string_agg(
                           DISTINCT medicine.medicine_name,
                           ', ' ORDER BY medicine.medicine_name
                       ),
                       'No medicines recorded'
                   ) AS medicines
            FROM prescription
            LEFT JOIN consultations AS consultation
                ON consultation.consultation_id = prescription.consultation_id
            LEFT JOIN patients AS patient
                ON patient.patient_id = consultation.patient_id
            LEFT JOIN staff
                ON staff.staff_id = prescription.staff_id
            LEFT JOIN prescription_detail AS detail
                ON detail.prescription_id = prescription.prescription_id
            LEFT JOIN medicine
                ON medicine.medicine_id = detail.medicine_id
            WHERE prescription.prescription_datetime >= $1::date
              AND prescription.prescription_datetime < ($2::date + INTERVAL '1 day')
            GROUP BY prescription.prescription_id,
                     prescription.prescription_datetime,
                     consultation.patient_id,
                     patient.patient_name,
                     staff.staff_name
            ORDER BY prescription.prescription_datetime DESC,
                     prescription.prescription_id DESC
        `, range)
    ]);

    return {
        startDate,
        endDate,
        doctorId,
        summary: summary.rows[0],
        patientGenderVisits: patientVisits.rows,
        attendanceTrend: attendanceTrend.rows,
        doctors: consultationsByDoctor.rows,
        doctorDiagnoses: doctorDiagnoses.rows,
        consultationTrend: consultationTrend.rows,
        facilityConsultationTrend: facilityConsultationTrend.rows,
        diagnoses: diagnoses.rows,
        labInvestigations: labInvestigations.rows,
        laboratoryTrend: laboratoryTrend.rows,
        dispensedMedicines: dispensedMedicines.rows,
        dispensingTrend: dispensingTrend.rows,
        prescriptions: prescriptionRecords.rows
    };
};

module.exports = { getPerformanceReport };
