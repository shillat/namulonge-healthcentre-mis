// Sidebar toggle
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

menuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("show");
});

// Display current date
const currentDate = document.getElementById("currentDate");

currentDate.textContent = new Date().toLocaleDateString("en-UG", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
});

// Logout
document.getElementById("logoutBtn").addEventListener("click", () => {
    logout();
});

const currentUser = getCurrentUser();
const currentRole = String(currentUser?.role || "").toLowerCase();
if (currentUser) {
    document.getElementById("loggedInUser").textContent =
        currentUser.username || "System User";
    document.getElementById("loggedInRole").textContent =
        currentUser.role || "System User";
}

const staffSummaryCard = document.getElementById("totalStaff").closest(".summary-card");
const staffSummaryColumn = document.getElementById("staffSummaryColumn");
const patientSummaryCard = document.getElementById("totalPatients").closest(".col-xl-3");
const consultationSummaryCard = document.getElementById("totalConsultations").closest(".col-xl-3");
const recentPatientsSection = document.getElementById("recentPatients").closest(".table-card");
const recentPatientsHeading = document.querySelector(".recent-header");
const laboratoryResultsSummaryColumn = document.getElementById("laboratoryResultsSummaryColumn");
const prescriptionsSummaryColumn = document.getElementById("prescriptionsSummaryColumn");
const recentRequestsSection = document.querySelector(".recent-requests-section");
const recentRequestsHeading = document.querySelector(".recent-requests-header");
const quickActionsHeading = document.getElementById("quickActionsHeading");
const quickActionsSection = document.getElementById("quickActionsSection");
const pharmacistPendingSection = document.getElementById("pharmacistPendingSection");
const pharmacistCompletedSection =
    document.getElementById("pharmacistCompletedSection");

function setSummaryCard(elementId, title, description, visible = true) {
    const element = document.getElementById(elementId);
    const card = element.closest(".summary-card");
    card.querySelector("p").textContent = title;
    card.querySelector("small").textContent = description;
    card.closest(".col-xl-3").hidden = !visible;
}

if (currentRole === "doctor") {
    setSummaryCard("totalLabRequests", "Pending Laboratory Requests", "Requests awaiting results");
    staffSummaryColumn.hidden = true;
    laboratoryResultsSummaryColumn.hidden = false;
    prescriptionsSummaryColumn.hidden = false;
    recentRequestsSection.hidden = false;
    recentRequestsHeading.hidden = false;
} else if (currentRole === "laboratory") {
    patientSummaryCard.hidden = true;
    consultationSummaryCard.hidden = true;
    staffSummaryColumn.hidden = true;
    laboratoryResultsSummaryColumn.hidden = false;
    recentPatientsSection.hidden = true;
    recentPatientsHeading.hidden = true;
} else if (currentRole === "pharmacist") {
    patientSummaryCard.hidden = true;
    laboratoryResultsSummaryColumn.hidden = true;
    prescriptionsSummaryColumn.hidden = true;
    recentPatientsSection.hidden = true;
    recentPatientsHeading.hidden = true;
    recentRequestsSection.hidden = true;
    recentRequestsHeading.hidden = true;
    quickActionsHeading.hidden = true;
    quickActionsSection.hidden = true;
    pharmacistPendingSection.hidden = false;
    pharmacistCompletedSection.hidden = false;
    setSummaryCard("totalConsultations", "Pending Prescriptions", "Awaiting dispensing or completion");
    setSummaryCard("totalLabRequests", "Medicines", "In the medicine catalogue");
    setSummaryCard("totalStaff", "Completed Prescriptions", "Fully dispensed");
} else if (currentRole !== "administrator") {
    staffSummaryCard.closest(".col-xl-3").hidden = true;
}

document.querySelectorAll(".quick-actions [data-dashboard-roles]").forEach(action => {
    const permitted = action.dataset.dashboardRoles.split(/\s+/);
    action.hidden = !permitted.includes(currentRole);
});

// Load dashboard summary information
async function loadDashboardData() {
    if (!getToken()) {
        checkAuthentication();
        return;
    }

    const getRecords = response => {
        const records = Array.isArray(response) ? response : response?.data;

        if (!Array.isArray(records)) {
            throw new Error("The API returned an invalid records response.");
        }

        return records;
    };

    const patientTable = document.getElementById("recentPatients");
    const requestsTable = document.getElementById("recentLabRequests");

    function formatDate(value) {
        if (!value) return "N/A";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "N/A";

        return date.toLocaleDateString("en-UG", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function formatDateTime(value) {
        if (!value) return "Not recorded";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Not recorded";
        return new Intl.DateTimeFormat("en-GB", {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
    }

    const endpoints = currentRole === "administrator"
        ? ["/patients", "/consultations", "/lab-requests", "/staff"]
        : currentRole === "doctor"
            ? ["/patients", "/consultations", "/lab-requests", "/lab-results", "/prescriptions"]
            : currentRole === "laboratory"
                ? ["/lab-requests", "/lab-results"]
                : ["/prescriptions", "/medicines"];

    const results = await Promise.all(endpoints.map(async endpoint => {
        try {
            return [endpoint, { records: getRecords(await apiRequest(endpoint)) }];
        } catch (error) {
            console.error(`Dashboard data loading error for ${endpoint}:`, error);
            return [endpoint, { error }];
        }
    }));
    const dataByEndpoint = new Map(results);

    function showCount(elementId, endpoint, getCount = records => records.length) {
        const element = document.getElementById(elementId);
        const result = dataByEndpoint.get(endpoint);
        if (!result || result.error) {
            showCountError(element, result?.error);
            return;
        }
        try {
            element.textContent = String(getCount(result.records));
            element.removeAttribute("title");
            element.classList.remove("text-danger");
        } catch (error) {
            console.error(`Dashboard count calculation error for ${elementId}:`, error);
            showCountError(element, error);
        }
    }

    function showCountError(element, error) {
        element.textContent = "Error";
        element.title = error?.message || "Unable to load this count.";
        element.classList.add("text-danger");
    }

    function displayPharmacistPrescriptions(elementId, records, status, error, emptyMessage) {
        const table = document.getElementById(elementId);
        table.replaceChildren();
        if (error) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 4;
            cell.className = "text-center text-danger";
            cell.textContent = "Unable to load prescription records.";
            return;
        }

        const matching = records
            .filter(prescription =>
                String(prescription.prescription_status || "").toLowerCase() === status
            )
            .sort((a, b) => {
                const timeA = a.prescription_datetime
                    ? new Date(a.prescription_datetime).getTime()
                    : NaN;
                const timeB = b.prescription_datetime
                    ? new Date(b.prescription_datetime).getTime()
                    : NaN;
                const hasTimeA = Number.isFinite(timeA);
                const hasTimeB = Number.isFinite(timeB);
                if (hasTimeA !== hasTimeB) return hasTimeA ? -1 : 1;
                if (hasTimeA && timeA !== timeB) return timeB - timeA;
                return Number(b.prescription_id) - Number(a.prescription_id);
            });

        if (matching.length === 0) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 4;
            cell.className = "text-center text-muted";
            cell.textContent = emptyMessage;
            return;
        }

        matching.slice(0, 5).forEach(prescription => {
            const row = table.insertRow();
            row.insertCell().textContent =
                prescription.prescription_id ?? "—";
            row.insertCell().textContent = prescription.patient_name ||
                (prescription.patient_id
                    ? `Patient #${prescription.patient_id}`
                    : "—");
            row.insertCell().textContent =
                formatDateTime(prescription.prescription_datetime);
            const statusCell = row.insertCell();
            const badge = document.createElement("span");
            badge.className = status === "completed"
                ? "badge bg-success"
                : "badge bg-warning text-dark";
            badge.textContent = status === "completed" ? "Completed" : "Pending";
            statusCell.appendChild(badge);
        });
    }

    if (currentRole === "administrator" || currentRole === "doctor") {
        showCount("totalPatients", "/patients");
        showCount("totalConsultations", "/consultations");
        if (currentRole === "administrator") {
            showCount("totalLabRequests", "/lab-requests");
            showCount("totalStaff", "/staff");
        } else {
            showCount("totalLabRequests", "/lab-requests", records =>
                records.filter(request =>
                    String(request.status || "").trim().toLowerCase() === "pending"
                ).length
            );
            showCount("totalLabResults", "/lab-results");
            showCount("totalPrescriptions", "/prescriptions");
        }

        const patientsResult = dataByEndpoint.get("/patients");
        patientTable.replaceChildren();
        if (patientsResult?.error) {
            const row = patientTable.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 5;
            cell.className = "text-center text-danger";
            cell.textContent = "Unable to load patient records.";
        } else {
            const patients = patientsResult?.records || [];
            if (patients.length === 0) {
                const row = patientTable.insertRow();
                const cell = row.insertCell();
                cell.colSpan = 5;
                cell.className = "text-center";
                cell.textContent = "No patient records available.";
            } else {
                patients.slice(0, 5).forEach(patient => {
                    const row = patientTable.insertRow();
                    [
                        patient.patient_id ?? "—",
                        patient.patient_name ?? "—",
                        patient.gender ?? "—",
                        patient.contact ?? "—",
                        formatDate(patient.registration_date)
                    ].forEach(value => row.insertCell().textContent = value);
                });
            }
        }
    } else if (currentRole === "laboratory") {
        showCount("totalLabRequests", "/lab-requests");
        showCount("totalLabResults", "/lab-results");
    } else if (currentRole === "pharmacist") {
        showCount("totalConsultations", "/prescriptions", prescriptions =>
            prescriptions.filter(prescription =>
                String(prescription.prescription_status || "").toLowerCase() === "pending"
            ).length
        );
        showCount("totalLabRequests", "/medicines");
        showCount("totalStaff", "/prescriptions", prescriptions =>
            prescriptions.filter(prescription =>
                String(prescription.prescription_status || "").toLowerCase() === "completed"
            ).length
        );

        const prescriptionsResult = dataByEndpoint.get("/prescriptions");
        const prescriptions = prescriptionsResult?.records || [];
        displayPharmacistPrescriptions(
            "pendingPrescriptions",
            prescriptions,
            "pending",
            prescriptionsResult?.error,
            "No pending prescriptions."
        );
        displayPharmacistPrescriptions(
            "recentCompletedPrescriptions",
            prescriptions,
            "completed",
            prescriptionsResult?.error,
            "No completed prescriptions yet."
        );
    }

    if (currentRole === "doctor") {
        requestsTable.replaceChildren();
        const requestsResult = dataByEndpoint.get("/lab-requests");
        if (requestsResult?.error) {
            const row = requestsTable.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 5;
            cell.className = "text-center text-danger";
            cell.textContent = "Unable to load laboratory requests.";
        } else {
            const requests = requestsResult?.records || [];
            if (requests.length === 0) {
                const row = requestsTable.insertRow();
                const cell = row.insertCell();
                cell.colSpan = 5;
                cell.className = "text-center";
                cell.textContent = "No laboratory requests found.";
            } else {
                requests.slice(0, 5).forEach(request => {
                    const row = requestsTable.insertRow();
                    [
                        request.request_id ?? "—",
                        request.patient_name
                            ? `${request.patient_name} (#${request.patient_id})`
                            : `Patient #${request.patient_id ?? "?"}`,
                        request.test_name ?? "—",
                        formatDate(request.request_date),
                        request.status ?? "Unknown"
                    ].forEach(value => row.insertCell().textContent = value);
                });
            }
        }
    }
}

loadDashboardData();