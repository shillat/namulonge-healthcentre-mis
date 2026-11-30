const reportSummaryBody = document.getElementById("reportSummaryBody");
const reportMessage = document.getElementById("reportMessage");
const reportGeneratedAt = document.getElementById("reportGeneratedAt");
const printReportButton = document.getElementById("printReportButton");
const patientRegistrationFilterForm =
    document.getElementById("patientRegistrationFilterForm");
const patientRegistrationStartDate =
    document.getElementById("patientRegistrationStartDate");
const patientRegistrationEndDate =
    document.getElementById("patientRegistrationEndDate");
const clearPatientRegistrationFilter =
    document.getElementById("clearPatientRegistrationFilter");
const patientRegistrationMessage =
    document.getElementById("patientRegistrationMessage");
const patientRegistrationReportBody =
    document.getElementById("patientRegistrationReportBody");
const prescriptionReportFilterForm =
    document.getElementById("prescriptionReportFilterForm");
const prescriptionReportStartDate =
    document.getElementById("prescriptionReportStartDate");
const prescriptionReportEndDate =
    document.getElementById("prescriptionReportEndDate");
const clearPrescriptionReportFilter =
    document.getElementById("clearPrescriptionReportFilter");
const prescriptionReportMessage =
    document.getElementById("prescriptionReportMessage");
const prescriptionReportBody =
    document.getElementById("prescriptionReportBody");
let patientRegistrationRecords = [];
let prescriptionRecords = [];

const reportModules = [
    ["/patients", "Patient Records", "patients.html"],
    ["/consultations", "Consultations", "consultations.html"],
    ["/lab-requests", "Laboratory Requests", "lab-requests.html"],
    ["/lab-results", "Laboratory Results", "lab-results.html"],
    ["/medicines", "Medicines", "medicines.html"],
    ["/prescriptions", "Prescriptions", "prescriptions.html"],
    ["/dispensing", "Dispensing Records", "dispensing.html"]
];

function getReportRecords(response) {
    const records = Array.isArray(response) ? response : response?.data;
    if (!Array.isArray(records)) {
        throw new Error("A report endpoint returned an invalid records response.");
    }
    return records;
}

function getReportDateKey(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatReportDateTime(value) {
    if (!value) return "Not recorded";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Not recorded"
        : new Intl.DateTimeFormat("en-GB", {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
}

function renderPatientRegistrationReport() {
    const startDate = patientRegistrationStartDate.value;
    const endDate = patientRegistrationEndDate.value;
    patientRegistrationReportBody.replaceChildren();
    patientRegistrationMessage.className = "small mb-2";
    patientRegistrationMessage.textContent = "";

    if (startDate && endDate && startDate > endDate) {
        patientRegistrationMessage.className = "small mb-2 text-danger";
        patientRegistrationMessage.textContent =
            "The end date must be on or after the start date.";
        const row = patientRegistrationReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 3;
        cell.className = "text-center text-danger";
        cell.textContent = "Select a valid registration date range.";
        return;
    }

    const filteredRecords = patientRegistrationRecords
        .filter(patient => {
            const registrationDate = getReportDateKey(
                patient.registration_date
            );
            return (!startDate ||
                    (registrationDate && registrationDate >= startDate)) &&
                (!endDate ||
                    (registrationDate && registrationDate <= endDate));
        })
        .sort((a, b) => {
            const timeA = a.registration_date
                ? new Date(a.registration_date).getTime()
                : NaN;
            const timeB = b.registration_date
                ? new Date(b.registration_date).getTime()
                : NaN;
            const hasTimeA = Number.isFinite(timeA);
            const hasTimeB = Number.isFinite(timeB);
            if (hasTimeA !== hasTimeB) {
                return hasTimeA ? -1 : 1;
            }
            if (hasTimeA && timeA !== timeB) {
                return timeB - timeA;
            }
            return Number(b.patient_id) - Number(a.patient_id);
        });

    patientRegistrationMessage.textContent =
        `${filteredRecords.length} patient registration(s)`;
    if (filteredRecords.length === 0) {
        const row = patientRegistrationReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 3;
        cell.className = "text-center text-muted";
        cell.textContent = "No patient registrations match this date range.";
        return;
    }

    filteredRecords.forEach(patient => {
        const row = patientRegistrationReportBody.insertRow();
        row.insertCell().textContent = patient.patient_id ?? "—";
        row.insertCell().textContent = patient.patient_name ?? "—";
        row.insertCell().textContent =
            formatReportDateTime(patient.registration_date);
    });
}

function renderPrescriptionReport() {
    const startDate = prescriptionReportStartDate.value;
    const endDate = prescriptionReportEndDate.value;
    prescriptionReportBody.replaceChildren();
    prescriptionReportMessage.className = "small mb-2";
    prescriptionReportMessage.textContent = "";

    if (startDate && endDate && startDate > endDate) {
        prescriptionReportMessage.className = "small mb-2 text-danger";
        prescriptionReportMessage.textContent =
            "The end date must be on or after the start date.";
        const row = prescriptionReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.className = "text-center text-danger";
        cell.textContent = "Select a valid prescription date range.";
        return;
    }

    const filteredRecords = prescriptionRecords
        .filter(prescription => {
            const prescriptionDate = getReportDateKey(
                prescription.prescription_datetime
            );
            return (!startDate ||
                    (prescriptionDate && prescriptionDate >= startDate)) &&
                (!endDate ||
                    (prescriptionDate && prescriptionDate <= endDate));
        })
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

    prescriptionReportMessage.textContent =
        `${filteredRecords.length} prescription(s)`;
    if (filteredRecords.length === 0) {
        const row = prescriptionReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.className = "text-center text-muted";
        cell.textContent = "No prescriptions match this date range.";
        return;
    }

    filteredRecords.forEach(prescription => {
        const row = prescriptionReportBody.insertRow();
        row.insertCell().textContent = prescription.prescription_id ?? "—";
        row.insertCell().textContent = prescription.patient_name ||
            (prescription.patient_id
                ? `Patient #${prescription.patient_id}`
                : "—");
        row.insertCell().textContent = prescription.doctor_name || "—";
        row.insertCell().textContent =
            formatReportDateTime(prescription.prescription_datetime);
    });
}

async function loadFacilityReport() {
    reportMessage.textContent = "";
    reportSummaryBody.replaceChildren();
    const results = await Promise.all(reportModules.map(async ([endpoint, label, page]) => {
        try {
            const records = getReportRecords(await apiRequest(endpoint));
            return {
                label,
                page,
                count: records.length,
                records: endpoint === "/patients" || endpoint === "/prescriptions"
                    ? records
                    : null
            };
        } catch (error) {
            console.error(`Facility report loading error for ${endpoint}:`, error);
            return { label, page, error };
        }
    }));

    results.forEach(({ label, page, count, error }) => {
        const row = reportSummaryBody.insertRow();
        row.insertCell().textContent = label;
        const countCell = row.insertCell();
        countCell.textContent = error ? "Unavailable" : String(count);
        if (error) {
            countCell.className = "text-danger";
            countCell.title = error.message;
        }
        const actionCell = row.insertCell();
        const viewLink = document.createElement("a");
        viewLink.className = "btn btn-sm btn-outline-primary";
        viewLink.href = page;
        viewLink.textContent = "View";
        actionCell.appendChild(viewLink);
    });

    const patientReport = results.find(result => result.page === "patients.html");
    if (patientReport?.records) {
        patientRegistrationRecords = patientReport.records;
        renderPatientRegistrationReport();
    } else {
        patientRegistrationMessage.className = "small mb-2 text-danger";
        patientRegistrationMessage.textContent =
            "Patient registration records are unavailable.";
        patientRegistrationReportBody.replaceChildren();
        const row = patientRegistrationReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 3;
        cell.className = "text-center text-danger";
        cell.textContent = "Unable to load patient registrations.";
    }

    const prescriptionReport =
        results.find(result => result.page === "prescriptions.html");
    if (prescriptionReport?.records) {
        prescriptionRecords = prescriptionReport.records;
        renderPrescriptionReport();
    } else {
        prescriptionReportMessage.className = "small mb-2 text-danger";
        prescriptionReportMessage.textContent =
            "Prescription records are unavailable.";
        prescriptionReportBody.replaceChildren();
        const row = prescriptionReportBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.className = "text-center text-danger";
        cell.textContent = "Unable to load prescriptions.";
    }

    const failures = results.filter(result => result.error);
    if (failures.length > 0) {
        reportMessage.className = "alert alert-warning";
        reportMessage.textContent =
            `Some report counts could not be loaded: ${failures.map(result => result.label).join(", ")}.`;
    }
    reportGeneratedAt.textContent =
        `Generated ${new Date().toLocaleString("en-UG")}`;
}

printReportButton.addEventListener("click", () => window.MISReportPrint.print());
patientRegistrationFilterForm.addEventListener("submit", event => {
    event.preventDefault();
    renderPatientRegistrationReport();
});
clearPatientRegistrationFilter.addEventListener("click", () => {
    patientRegistrationStartDate.value = "";
    patientRegistrationEndDate.value = "";
    renderPatientRegistrationReport();
});
prescriptionReportFilterForm.addEventListener("submit", event => {
    event.preventDefault();
    renderPrescriptionReport();
});
clearPrescriptionReportFilter.addEventListener("click", () => {
    prescriptionReportStartDate.value = "";
    prescriptionReportEndDate.value = "";
    renderPrescriptionReport();
});
loadFacilityReport().catch(error => {
    console.error("Facility report loading error:", error);
    reportMessage.className = "alert alert-danger";
    reportMessage.textContent = "Unable to load the facility report.";
    reportSummaryBody.replaceChildren();
    const row = reportSummaryBody.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 3;
    cell.className = "text-center text-danger";
    cell.textContent = "Report data is unavailable.";
});
