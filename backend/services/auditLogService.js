const db = require("../config/db");

const recordableIdKeys = new Set([
    "patient_id",
    "visit_id",
    "consultation_id",
    "request_id",
    "result_id",
    "lab_result_id",
    "prescription_id",
    "prescription_detail_id",
    "medicine_id",
    "dispensing_id",
    "staff_id",
    "user_id"
]);

const ensureAuditLogSchema = async () => {
    await db.query(`
        CREATE TABLE IF NOT EXISTS audit_logs (
            audit_id BIGSERIAL PRIMARY KEY,
            event_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            event_category VARCHAR(24) NOT NULL,
            user_id INTEGER,
            staff_id INTEGER,
            username VARCHAR(255),
            staff_name VARCHAR(255),
            user_role VARCHAR(80),
            action VARCHAR(160) NOT NULL,
            module VARCHAR(100) NOT NULL,
            record_reference VARCHAR(255),
            outcome VARCHAR(16) NOT NULL CHECK (outcome IN ('Successful', 'Failed')),
            related_login_id BIGINT,
            ip_address VARCHAR(80)
        )
    `);
    await db.query(`
        CREATE INDEX IF NOT EXISTS audit_logs_event_time_idx
        ON audit_logs (event_time DESC)
    `);
    await db.query(`
        CREATE INDEX IF NOT EXISTS audit_logs_staff_event_time_idx
        ON audit_logs (staff_id, event_time DESC)
    `);
    await db.query(`
        CREATE INDEX IF NOT EXISTS audit_logs_category_action_idx
        ON audit_logs (event_category, action)
    `);
    await db.query(`
        CREATE OR REPLACE FUNCTION reject_audit_log_mutation()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION 'Audit log records are immutable';
        END;
        $$
    `);
    await db.query(`
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_trigger
                WHERE tgname = 'audit_logs_immutable'
                  AND tgrelid = 'audit_logs'::regclass
                  AND NOT tgisinternal
            ) THEN
                EXECUTE 'CREATE TRIGGER audit_logs_immutable
                         BEFORE UPDATE OR DELETE ON audit_logs
                         FOR EACH ROW EXECUTE FUNCTION reject_audit_log_mutation()';
            END IF;
        END;
        $$
    `);
};

const recordAuditEvent = async (event) => {
    const result = await db.query(
        `INSERT INTO audit_logs (
            event_category, user_id, staff_id, username, staff_name, user_role,
            action, module, record_reference, outcome, related_login_id, ip_address
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING audit_id`,
        [
            event.category,
            event.userId || null,
            event.staffId || null,
            event.username || null,
            event.staffName || null,
            event.role || null,
            event.action,
            event.module,
            event.recordReference == null ? null : String(event.recordReference),
            event.outcome,
            event.relatedLoginId || null,
            event.ipAddress || null
        ]
    );
    return result.rows[0].audit_id;
};

const findRecordKey = (value, key, depth = 0) => {
    if (!value || typeof value !== "object" || depth > 3) return null;
    if (Object.prototype.hasOwnProperty.call(value, key) &&
        (typeof value[key] === "string" || typeof value[key] === "number")) {
        return value[key];
    }
    for (const nestedValue of Object.values(value)) {
        const nestedReference = findRecordKey(nestedValue, key, depth + 1);
        if (nestedReference != null) return nestedReference;
    }
    return null;
};

const findAnyRecordKey = (value, depth = 0) => {
    if (!value || typeof value !== "object" || depth > 3) return null;
    for (const [key, nestedValue] of Object.entries(value)) {
        if (recordableIdKeys.has(key) &&
            (typeof nestedValue === "string" || typeof nestedValue === "number")) {
            return nestedValue;
        }
        const nestedReference = findAnyRecordKey(nestedValue, depth + 1);
        if (nestedReference != null) return nestedReference;
    }
    return null;
};

const extractRecordReference = (value, preferredKey) =>
    (preferredKey ? findRecordKey(value, preferredKey) : null) ??
    findAnyRecordKey(value);

const recordKeyFromPath = (path) => {
    const segment = path.split("/").filter(Boolean)[0];
    return {
        patients: path.includes("/visits") ? "visit_id" : "patient_id",
        consultations: "consultation_id",
        "lab-requests": "request_id",
        "lab-results": "result_id",
        medicines: "medicine_id",
        prescriptions: "prescription_id",
        "prescription-details": "prescription_detail_id",
        dispensing: "dispensing_id",
        staff: "staff_id",
        "user-accounts": "user_id"
    }[segment];
};

const moduleFromPath = (path) => {
    const parts = path.split("/").filter(Boolean);
    const segment = (parts[0] === "api" ? parts[1] : parts[0]) || "system";
    const labels = {
        patients: "Patients",
        consultations: "Consultations",
        "lab-requests": "Laboratory Requests",
        "lab-results": "Laboratory Results",
        medicines: "Medicines",
        prescriptions: "Prescriptions",
        "prescription-details": "Prescription Details",
        dispensing: "Dispensing",
        staff: "Staff Management",
        "user-accounts": "User Accounts",
        "performance-reports": "Performance Reports",
        "audit-logs": "Security & Activity Log",
        auth: "Security"
    };
    return labels[segment] || segment;
};

const actionFromRequest = (req, module) => {
    const methodActions = {
        GET: "Viewed",
        POST: "Created",
        PUT: "Updated",
        PATCH: "Updated",
        DELETE: "Deleted"
    };
    let action = methodActions[req.method] || "Accessed";
    const path = req.path.toLowerCase();

    if (path.includes("/visits")) {
        return req.method === "POST"
            ? "Patient visit recorded"
            : "Patient visit history viewed";
    }
    if (module === "Patients" && req.method === "POST") return "Patient registered";
    if (module === "Staff Management" && req.method === "POST") return "Staff registered";
    if (module === "User Accounts" && req.method === "POST") return "User account created";
    if (module === "Consultations" && req.method === "POST") return "Consultation created";
    if (module === "Laboratory Requests" && req.method === "POST") return "Laboratory request created";
    if (module === "Laboratory Results" && req.method === "POST") return "Laboratory result recorded";
    if (module === "Prescriptions" && req.method === "POST") return "Prescription created";
    if (module === "Dispensing" && req.method === "POST") return "Medicine dispensing recorded";

    if (module === "User Accounts" && req.method === "PUT") {
        const changes = [];
        if (req.body?.password) changes.push("password changed");
        if (req.body?.account_role) changes.push("role or permissions changed");
        return changes.length
            ? `User account updated (${changes.join(", ")})`
            : "User account updated";
    }
    if (module === "Staff Management" && req.method === "PUT") {
        return req.body?.role
            ? "Staff record updated (role or permissions changed)"
            : "Staff record updated";
    }
    if (module === "Patients" && req.method === "DELETE") return "Patient record deleted";

    return `${module} record ${action.toLowerCase()}`;
};

const auditApiActivity = (req, res, next) => {
    const path = req.path || "";
    if (path === "/auth/login") return next();

    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
    const isRead = req.method === "GET";
    let auditAttempted = false;
    let recordReference = req.params?.id ||
        req.params?.patientId ||
        extractRecordReference(req.body);

    const originalJson = res.json.bind(res);
    const recordResponse = (statusCode) => {
        const denied = statusCode === 401 || statusCode === 403;
        if (!isMutation && !isRead && !denied) return null;
        if (path === "/auth/logout" && !denied) return null;
        if (path === "/audit-logs" && isRead && !denied) return null;

        auditAttempted = true;
        const module = moduleFromPath(path);
        const user = req.user || {};
        return recordAuditEvent({
            category: denied ? "security" : "activity",
            userId: user.user_id,
            staffId: user.staff_id,
            username: user.username,
            staffName: user.staff_name,
            role: user.role,
            action: denied
                ? "Unauthorized access attempt"
                : actionFromRequest(req, module),
            module,
            recordReference,
            outcome: statusCode < 400 ? "Successful" : "Failed",
            ipAddress: req.ip
        }).catch(error => {
            console.error("Audit log recording failed:", error.message);
        });
    };

    res.json = (body) => {
        const preferredKey = recordKeyFromPath(path);
        recordReference = extractRecordReference(body, preferredKey) ??
            recordReference ??
            req.params?.id ??
            req.params?.patientId ??
            extractRecordReference(req.body, preferredKey);
        const auditWrite = recordResponse(res.statusCode);
        return auditWrite
            ? auditWrite.then(() => originalJson(body))
            : originalJson(body);
    };

    res.on("finish", () => {
        if (!auditAttempted) recordResponse(res.statusCode);
    });

    next();
};

const getAuditReport = async (filters) => {
    const conditions = ["event_time >= $1::date", "event_time < ($2::date + INTERVAL '1 day')"];
    const values = [filters.startDate, filters.endDate];
    const addFilter = (sql, value) => {
        values.push(value);
        conditions.push(sql.replace("?", `$${values.length}`));
    };

    if (filters.staffId) addFilter("staff_id = ?", filters.staffId);
    if (filters.role) addFilter("lower(user_role) = lower(?)", filters.role);
    if (filters.category) addFilter("event_category = ?", filters.category);
    if (filters.module) addFilter("module = ?", filters.module);
    if (filters.outcome) addFilter("outcome = ?", filters.outcome);
    if (filters.search) {
        values.push(`%${filters.search}%`);
        conditions.push(
            `concat_ws(' ', username, staff_name, user_role, action, module, record_reference, outcome) ILIKE $${values.length}`
        );
    }
    const where = conditions.join(" AND ");
    const staffValues = [filters.startDate, filters.endDate];
    const staffConditions = [
        "event_time >= $1::date",
        "event_time < ($2::date + INTERVAL '1 day')",
        "staff_id IS NOT NULL"
    ];
    if (filters.staffId) {
        staffValues.push(filters.staffId);
        staffConditions.push(`staff_id = $${staffValues.length}`);
    }
    if (filters.role) {
        staffValues.push(filters.role);
        staffConditions.push(`lower(user_role) = lower($${staffValues.length})`);
    }
    const staffWhere = staffConditions.join(" AND ");

    const [
        activityLogs,
        loginRecords,
        logoutRecords,
        staffLoginPatterns,
        staffMembers,
        summary
    ] =
        await Promise.all([
            db.query(
                `SELECT audit_id, event_time, event_category, staff_id, username,
                        staff_name, user_role, action, module, record_reference, outcome
                 FROM audit_logs
                 WHERE ${where}
                 ORDER BY event_time DESC, audit_id DESC
                 LIMIT 1000`,
                values
            ),
            db.query(
                `SELECT login.audit_id, login.event_time AS login_time,
                        (SELECT min(logout.event_time)
                         FROM audit_logs logout
                         WHERE logout.related_login_id = login.audit_id
                           AND logout.action = 'Logout') AS logout_time,
                        login.staff_id, login.username, login.staff_name,
                        login.user_role, login.outcome
                 FROM audit_logs login
                 WHERE ${where}
                   AND login.event_category = 'login'
                 ORDER BY login.event_time DESC, login.audit_id DESC
                 LIMIT 1000`,
                values
            ),
            db.query(
                `SELECT audit_id, related_login_id, event_time AS logout_time,
                        staff_id, username, staff_name, user_role, outcome
                 FROM audit_logs
                 WHERE ${where}
                   AND event_category = 'session'
                   AND action = 'Logout'
                 ORDER BY event_time DESC, audit_id DESC
                 LIMIT 1000`,
                values
            ),
            db.query(
                `SELECT staff_id, staff_name, user_role,
                        event_time::date::text AS activity_date,
                        min(event_time) FILTER (
                            WHERE event_category = 'login' AND outcome = 'Successful'
                        ) AS first_successful_login,
                        max(event_time) FILTER (
                            WHERE event_category IN ('activity', 'security')
                        ) AS last_system_activity,
                        max(event_time) FILTER (WHERE action = 'Logout') AS logout_time,
                        count(*) FILTER (
                            WHERE event_category = 'login' AND outcome = 'Failed'
                        )::int AS failed_login_attempts
                 FROM audit_logs
                 WHERE ${staffWhere}
                 GROUP BY staff_id, staff_name, user_role, event_time::date
                 ORDER BY activity_date DESC, staff_name`,
                staffValues
            ),
            db.query(
                `SELECT staff_id, staff_name, role
                 FROM staff
                 ORDER BY staff_name, staff_id`
            ),
            db.query(
                `SELECT
                    count(*) FILTER (
                        WHERE event_category = 'login' AND outcome = 'Successful'
                    )::int AS successful_logins,
                    count(*) FILTER (
                        WHERE event_category = 'login' AND outcome = 'Failed'
                    )::int AS failed_logins,
                    count(*) FILTER (
                        WHERE event_category = 'security'
                    )::int AS security_events,
                    count(*) FILTER (
                        WHERE event_category = 'activity'
                    )::int AS user_activities
                 FROM audit_logs
                 WHERE ${where}`,
                values
            )
        ]);
    const repeatedFailedLogins = await db.query(
        `SELECT username, count(*)::int AS failed_attempts,
                min(event_time) AS first_attempt, max(event_time) AS last_attempt
         FROM audit_logs
         WHERE event_category = 'login'
           AND outcome = 'Failed'
           AND username IS NOT NULL
           AND ${where}
         GROUP BY username
         HAVING count(*) >= 2
         ORDER BY failed_attempts DESC, last_attempt DESC
         LIMIT 100`,
        values
    );

    return {
        activityLogs: activityLogs.rows,
        loginRecords: loginRecords.rows,
        logoutRecords: logoutRecords.rows,
        staffLoginPatterns: staffLoginPatterns.rows,
        staffMembers: staffMembers.rows,
        summary: {
            ...summary.rows[0],
            repeatedFailedLogins: repeatedFailedLogins.rows
        }
    };
};

module.exports = {
    ensureAuditLogSchema,
    recordAuditEvent,
    auditApiActivity,
    getAuditReport
};
