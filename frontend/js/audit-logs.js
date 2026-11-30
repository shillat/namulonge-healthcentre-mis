const auditFilterForm = document.getElementById("auditFilterForm");
const auditMessage = document.getElementById("auditMessage");
const auditGenerateButton = document.getElementById("generateAuditButton");

function localDateString(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatAuditDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("en-UG", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function setAuditMessage(message, type = "warning") {
    auditMessage.textContent = message;
    auditMessage.className = message ? `alert alert-${type}` : "alert";
}

function setRows(bodyId, rows, columns, emptyMessage) {
    const body = document.getElementById(bodyId);
    body.replaceChildren();
    if (!rows.length) {
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = columns.length;
        cell.className = "text-center text-muted";
        cell.textContent = emptyMessage;
        return;
    }

    rows.forEach(item => {
        const row = body.insertRow();
        columns.forEach(column => {
            const cell = row.insertCell();
            cell.textContent = column.format
                ? column.format(item[column.key])
                : String(item[column.key] ?? "—");
        });
    });
}

function populateStaffFilter(staffMembers) {
    const select = document.getElementById("auditStaffFilter");
    const selected = select.value;
    select.replaceChildren(new Option("All staff", ""));
    staffMembers.forEach(staff => {
        select.add(new Option(`${staff.staff_name} (${staff.role})`, staff.staff_id));
    });
    if (staffMembers.some(staff => String(staff.staff_id) === selected)) {
        select.value = selected;
    }
}

function renderAuditReport(report) {
    populateStaffFilter(report.staffMembers);
    const summary = report.summary;
    document.getElementById("successfulLoginCount").textContent =
        String(Number(summary.successful_logins) || 0);
    document.getElementById("failedLoginCount").textContent =
        String(Number(summary.failed_logins) || 0);
    document.getElementById("securityEventCount").textContent =
        String(Number(summary.security_events) || 0);
    document.getElementById("userActivityCount").textContent =
        String(Number(summary.user_activities) || 0);

    const linkedLogins = new Set(report.loginRecords.map(login => String(login.audit_id)));
    const unlinkedLogoutRows = report.logoutRecords
        .filter(logout => !logout.related_login_id ||
            !linkedLogins.has(String(logout.related_login_id)))
        .map(logout => ({ ...logout, login_time: null }));
    setRows("loginRecordsBody", [
        ...report.loginRecords,
        ...unlinkedLogoutRows
    ].sort((left, right) =>
        new Date(right.logout_time || right.login_time) -
        new Date(left.logout_time || left.login_time)
    ), [
        { key: "staff_name" },
        { key: "username" },
        { key: "user_role" },
        { key: "login_time", format: formatAuditDate },
        { key: "logout_time", format: formatAuditDate },
        { key: "outcome" }
    ], "No login records match these filters.");
    setRows("staffPatternsBody", report.staffLoginPatterns, [
        { key: "staff_name" },
        { key: "user_role" },
        { key: "activity_date" },
        { key: "first_successful_login", format: formatAuditDate },
        { key: "last_system_activity", format: formatAuditDate },
        { key: "logout_time", format: formatAuditDate },
        { key: "failed_login_attempts" }
    ], "No staff login activity matches these filters.");

    const activities = report.activityLogs.filter(log =>
        !["login", "session"].includes(log.event_category)
    );
    setRows("activityRecordsBody", activities, [
        { key: "event_time", format: formatAuditDate },
        { key: "staff_name" },
        { key: "username" },
        { key: "user_role" },
        { key: "action" },
        { key: "module" },
        { key: "record_reference" },
        { key: "outcome" }
    ], "No user activities or security events match these filters.");
    setRows("repeatedFailuresBody", summary.repeatedFailedLogins, [
        { key: "username" },
        { key: "failed_attempts" },
        { key: "first_attempt", format: formatAuditDate },
        { key: "last_attempt", format: formatAuditDate }
    ], "No repeated failed login attempts in this period.");
}

async function loadAuditReport() {
    const startDate = document.getElementById("auditStartDate").value;
    const endDate = document.getElementById("auditEndDate").value;
    if (!startDate || !endDate || startDate > endDate) {
        setAuditMessage("Select a valid start and end date.", "warning");
        return;
    }

    auditGenerateButton.disabled = true;
    auditGenerateButton.textContent = "Searching...";
    setAuditMessage("");
    try {
        const params = new URLSearchParams({
            startDate,
            endDate
        });
        const filters = {
            staffId: "auditStaffFilter",
            role: "auditRoleFilter",
            activityType: "auditTypeFilter",
            module: "auditModuleFilter",
            status: "auditStatusFilter",
            search: "auditSearch"
        };
        Object.entries(filters).forEach(([parameter, id]) => {
            const value = document.getElementById(id).value.trim();
            if (value) params.set(parameter, value);
        });

        const response = await apiRequest(`/audit-logs?${params}`);
        const report = response?.data;
        if (!report || !Array.isArray(report.activityLogs) ||
            !Array.isArray(report.loginRecords) ||
                !Array.isArray(report.logoutRecords) ||
                !Array.isArray(report.staffLoginPatterns) ||
            !Array.isArray(report.staffMembers) ||
            !Array.isArray(report.summary?.repeatedFailedLogins)) {
            throw new Error("The audit log response was invalid.");
        }
        renderAuditReport(report);
    } catch (error) {
        console.error("Audit log loading error:", error);
        setAuditMessage(error.message || "Unable to retrieve audit logs.", "danger");
        [
            "successfulLoginCount",
            "failedLoginCount",
            "securityEventCount",
            "userActivityCount"
        ].forEach(id => {
            document.getElementById(id).textContent = "—";
        });
        setRows("loginRecordsBody", [], [{}, {}, {}, {}, {}, {}], "Audit log data is unavailable.");
        setRows("staffPatternsBody", [], [{}, {}, {}, {}, {}, {}, {}], "Audit log data is unavailable.");
        setRows("repeatedFailuresBody", [], [{}, {}, {}, {}], "Audit log data is unavailable.");
        setRows("activityRecordsBody", [], [{}, {}, {}, {}, {}, {}, {}, {}], "Audit log data is unavailable.");
    } finally {
        auditGenerateButton.disabled = false;
        auditGenerateButton.textContent = "Search Logs";
    }
}

auditFilterForm.addEventListener("submit", event => {
    event.preventDefault();
    loadAuditReport();
});
document.getElementById("clearAuditFilters").addEventListener("click", () => {
    auditFilterForm.reset();
    loadAuditReport();
});
document.getElementById("printAuditButton").addEventListener("click", () => window.MISReportPrint.print());
document.getElementById("exportAuditButton").addEventListener("click", () => window.MISReportPrint.print());

const today = new Date();
const weekAgo = new Date(today);
weekAgo.setDate(weekAgo.getDate() - 6);
document.getElementById("auditStartDate").value = localDateString(weekAgo);
document.getElementById("auditEndDate").value = localDateString(today);
loadAuditReport();
