document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("consultationForm");
    const patientInput = document.getElementById("patientSearch");
    const patientId = document.getElementById("patientId");
    const patientSuggestions = document.getElementById("patientSuggestions");
    const staffSelect = document.getElementById("staffId");
    const visitSelect = document.getElementById("patientVisitId");
    const visitWeightDisplay = document.getElementById("visitWeightDisplay");
    const consultationDate = document.getElementById("consultationDate");
    const consultationId = document.getElementById("consultationId");
    const reason = document.getElementById("reasonForVisit");
    const referral = document.getElementById("referralInformation");
    const symptoms = document.getElementById("symptoms");
    const diagnosis = document.getElementById("diagnosis");
    const treatment = document.getElementById("treatment");
    const followUp = document.getElementById("followUp");
    const tableBody = document.getElementById("consultationTableBody");
    const searchInput = document.getElementById("searchInput");
    const saveButton = document.getElementById("saveButton");
    const cancelButton = document.getElementById("cancelButton");
    const formHeading = document.getElementById("formHeading");
    const formMessage = document.getElementById("formMessage");
    const patientDetails = document.getElementById("selectedPatientDetails");
    const detailsDialog = document.getElementById("consultationDetailsDialog");
    const detailsContent = document.getElementById("consultationDetailsContent");
    const closeDetailsButton = document.getElementById("closeDetailsButton");
    const printSummaryButton = document.getElementById("printVisitSummaryButton");
    const dialogHeading = document.getElementById("detailsDialogHeading");

    let consultationRecords = [];
    let patients = [];
    let submissionInProgress = false;
    let selectedPatientInput = "";
    let patientVisitRecords = [];
    let visitLoadSequence = 0;
    let summaryRecord = null;
    const currentUser = getCurrentUser();
    const role = String(currentUser?.role || "").toLowerCase();
    const canEdit = role === "doctor";
    form.closest(".content-card").hidden = !canEdit;

    function getRecords(response) {
        const records = Array.isArray(response) ? response : response?.data;
        if (!Array.isArray(records)) {
            throw new Error("The API returned an invalid records response.");
        }
        return records;
    }

    function getRecord(response) {
        return response?.data || response;
    }

    function showMessage(message, type) {
        formMessage.textContent = message;
        formMessage.className = `mt-3 text-${type}`;
    }

    function formatDateTime(value) {
        if (!value) return "";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
    }

    function toDateTimeLocal(value) {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
        return date.toISOString().slice(0, 16);
    }

    function setCurrentDateTime() {
        consultationDate.value = toDateTimeLocal(new Date());
    }

    function updateVisitWeightDisplay() {
        const selectedVisit = patientVisitRecords.find(
            visit => String(visit.visit_id) === String(visitSelect.value)
        );
        visitWeightDisplay.textContent = selectedVisit
            ? `Recorded weight: ${selectedVisit.weight_kg == null
                ? "Not provided"
                : `${selectedVisit.weight_kg} kg`} — ${formatDateTime(selectedVisit.visit_date)}`
            : "No recorded visit selected. Reception can check in the patient and record weight.";
    }

    async function loadPatientVisits(
        patientIdentifier,
        selectedVisitId = null,
        selectLatest = true
    ) {
        const sequence = ++visitLoadSequence;
        visitSelect.replaceChildren(new Option("Loading visits...", ""));
        visitSelect.disabled = true;
        patientVisitRecords = [];
        try {
            patientVisitRecords = getRecords(
                await apiRequest(`/patients/${patientIdentifier}/visits`)
            );
            if (sequence !== visitLoadSequence) return;
            visitSelect.replaceChildren(new Option("No visit selected", ""));
            patientVisitRecords.forEach(visit => {
                const date = formatDateTime(visit.visit_date) || `Visit #${visit.visit_id}`;
                const weight = visit.weight_kg == null
                    ? "weight not recorded"
                    : `${visit.weight_kg} kg`;
                visitSelect.add(new Option(`${date} - ${weight}`, visit.visit_id));
            });
            if (selectedVisitId &&
                patientVisitRecords.some(visit =>
                    String(visit.visit_id) === String(selectedVisitId)
                )) {
                visitSelect.value = String(selectedVisitId);
            } else if (selectLatest && patientVisitRecords.length > 0) {
                visitSelect.value = String(patientVisitRecords[0].visit_id);
            }
            visitSelect.disabled = patientVisitRecords.length === 0;
            updateVisitWeightDisplay();
        } catch (error) {
            if (sequence !== visitLoadSequence) return;
            patientVisitRecords = [];
            visitSelect.replaceChildren(new Option("Unable to load visits", ""));
            visitSelect.disabled = true;
            visitWeightDisplay.textContent = "Patient visit measurements could not be loaded.";
            showMessage(error.message || "Unable to load patient visits.", "danger");
        }
    }

    function displayPatientDetails(patient) {
        patientDetails.replaceChildren();
        patientDetails.hidden = !patient;
        if (!patient) return;

        const fields = [
            ["Patient ID", patient.patient_id],
            ["Name", patient.patient_name],
            ["Age", patient.age],
            ["Gender", patient.gender],
            ["Address", patient.address],
            ["Contact", patient.contact],
            ["Next of kin", patient.next_of_kin],
            ["Relationship", patient.next_of_kin_relationship],
            ["Next-of-kin contact", patient.next_of_kin_contact]
        ];

        fields.forEach(([label, value]) => {
            const line = document.createElement("div");
            const strong = document.createElement("strong");
            strong.textContent = `${label}: `;
            line.append(strong, document.createTextNode(
                value == null || value === "" ? "Not provided" : String(value)
            ));
            patientDetails.appendChild(line);
        });
    }

    function hidePatientSuggestions() {
        patientSuggestions.hidden = true;
        patientInput.setAttribute("aria-expanded", "false");
    }

    async function selectPatient(patient, selectedVisitId = null, selectLatest = true) {
        patientId.value = String(patient.patient_id);
        patientInput.value = `${patient.patient_name} (#${patient.patient_id})`;
        selectedPatientInput = patientInput.value;
        hidePatientSuggestions();
        displayPatientDetails(patient);
        await loadPatientVisits(patient.patient_id, selectedVisitId, selectLatest);
    }

    function renderPatientSuggestions() {
        if (patientId.value && patientInput.value === selectedPatientInput) {
            hidePatientSuggestions();
            return;
        }

        const term = patientInput.value.trim().toLocaleLowerCase();
        const patientIdTerm = term.replace(/^#/, "");
        patientSuggestions.replaceChildren();
        patientId.value = "";
        selectedPatientInput = "";
        displayPatientDetails(null);
        visitLoadSequence += 1;
        patientVisitRecords = [];
        visitSelect.replaceChildren(new Option("Select a patient first", ""));
        visitSelect.disabled = true;
        visitWeightDisplay.textContent = "Select a patient to load visit measurements.";

        if (!term) {
            hidePatientSuggestions();
            return;
        }

        const matches = patients.filter(patient =>
            String(patient.patient_id).toLocaleLowerCase().includes(patientIdTerm) ||
            String(patient.patient_name || "").toLocaleLowerCase().includes(term)
        ).slice(0, 12);

        matches.forEach(patient => {
            const option = document.createElement("button");
            option.type = "button";
            option.className = "list-group-item list-group-item-action";
            option.setAttribute("role", "option");
            option.textContent = `#${patient.patient_id} - ${patient.patient_name}`;
            option.patientRecord = patient;
            option.addEventListener("mousedown", event => event.preventDefault());
            option.addEventListener("click", () => selectPatient(patient));
            patientSuggestions.appendChild(option);
        });

        if (matches.length === 0) {
            const empty = document.createElement("div");
            empty.className = "list-group-item text-muted";
            empty.textContent = "No matching registered patients.";
            patientSuggestions.appendChild(empty);
        }

        patientSuggestions.hidden = false;
        patientInput.setAttribute("aria-expanded", "true");
    }

    async function loadPatients() {
        try {
            patients = getRecords(await apiRequest("/patients"));
            if (consultationRecords.length > 0) {
                displayConsultations(consultationRecords);
            }
        } catch (error) {
            console.error("Patient loading error:", error);
            showMessage(error.message, "danger");
        }
    }

    async function loadDoctors() {
        try {
            const doctors = getRecords(await apiRequest("/staff?role=doctor"));
            const preferredOrder = [
                "DR. NAGOBI LYNN",
                "DR. SSEBULIME DEUS",
                "DR. MUSAMBI FRANK"
            ];
            const preferredDoctors = doctors.filter(doctor =>
                preferredOrder.includes(String(doctor.staff_name).toUpperCase())
            );
            preferredDoctors.sort((first, second) =>
                preferredOrder.indexOf(String(first.staff_name).toUpperCase()) -
                preferredOrder.indexOf(String(second.staff_name).toUpperCase())
            );

            staffSelect.replaceChildren(new Option("Select doctor", ""));
            preferredDoctors.forEach(doctor => {
                const option = new Option(doctor.staff_name, doctor.staff_id);
                staffSelect.appendChild(option);
            });

            if (preferredDoctors.length === 0) {
                throw new Error("No doctor staff records are available.");
            }
        } catch (error) {
            console.error("Doctor loading error:", error);
            showMessage(error.message, "danger");
        }
    }

    async function loadConsultations() {
        try {
            consultationRecords = getRecords(await apiRequest("/consultations"));
            displayConsultations(consultationRecords);
        } catch (error) {
            console.error("Consultation loading error:", error);
            tableBody.replaceChildren();
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.className = "text-danger text-center";
            cell.textContent = "Failed to load consultation records.";
        }
    }

    function createCell(row, value) {
        const cell = row.insertCell();
        cell.textContent = value == null ? "" : String(value);
        return cell;
    }

    function displayConsultations(records) {
        tableBody.replaceChildren();

        if (records.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.className = "text-center";
            cell.textContent = "No consultation records found.";
            return;
        }

        records.forEach(record => {
            const row = tableBody.insertRow();
            createCell(row, record.consultation_id);
            createCell(row, record.patient_name ||
                patients.find(patient =>
                    String(patient.patient_id) === String(record.patient_id)
                )?.patient_name || "Patient name unavailable");
            createCell(row, record.patient_id);
            createCell(row, record.doctor_name || `Staff #${record.staff_id}`);
            createCell(row, record.diagnosis);
            createCell(row, formatDateTime(record.consultation_date));

            const actions = row.insertCell();
            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className = "btn btn-sm btn-outline-primary me-2";
            viewButton.textContent = "View details";
            viewButton.addEventListener("click", () => viewConsultation(record.consultation_id));
            actions.appendChild(viewButton);

            const summaryButton = document.createElement("button");
            summaryButton.type = "button";
            summaryButton.className = "btn btn-sm btn-outline-success me-2";
            summaryButton.textContent = "Visit summary";
            summaryButton.addEventListener("click", () =>
                viewConsultation(record.consultation_id, true)
            );
            actions.appendChild(summaryButton);

            if (canEdit) {
                const editButton = document.createElement("button");
                editButton.type = "button";
                editButton.className = "btn btn-sm btn-primary";
                editButton.textContent = "Edit";
                editButton.addEventListener("click", () => editConsultation(record));
                actions.appendChild(editButton);
            }
        });
    }

    function appendField(container, label, value) {
        const row = document.createElement("div");
        row.className = "mb-2";
        const strong = document.createElement("strong");
        strong.textContent = `${label}: `;
        row.append(strong, document.createTextNode(
            value == null || value === "" ? "Not provided" : String(value)
        ));
        container.appendChild(row);
    }

    function appendSection(container, title) {
        const heading = document.createElement("h6");
        heading.className = "mt-3 mb-2";
        heading.textContent = title;
        container.appendChild(heading);
    }

    function renderConsultationDetails(record) {
        detailsContent.replaceChildren();
        appendSection(detailsContent, "Consultation");
        [
            ["Consultation ID", record.consultation_id],
            ["Date and time", formatDateTime(record.consultation_date)],
            ["Attending doctor", record.doctor_name || `Staff #${record.staff_id}`],
            ["Chief complaint", record.reason_for_visit],
            ["Referral information", record.referral_information],
            ["Clinical findings", record.symptoms],
            ["Diagnosis", record.diagnosis],
            ["Treatment / management plan", record.treatment],
            ["Follow-up instructions", record.follow_up]
        ].forEach(([label, value]) => appendField(detailsContent, label, value));

        appendSection(detailsContent, "Patient");
        [
            ["Patient ID", record.patient_id],
            ["Name", record.patient_name],
            ["Age", record.age],
            ["Gender", record.gender],
            ["Visit weight", record.visit_weight_kg == null
                ? "Not recorded"
                : `${record.visit_weight_kg} kg`],
            ["Visit date", formatDateTime(record.visit_date || record.consultation_date)],
            ["Address", record.address],
            ["Contact", record.contact],
            ["Next of kin", record.next_of_kin],
            ["Next-of-kin relationship", record.next_of_kin_relationship],
            ["Next-of-kin contact", record.next_of_kin_contact]
        ].forEach(([label, value]) => appendField(detailsContent, label, value));

        appendSection(detailsContent, "Laboratory requests and results");
        const requests = Array.isArray(record.laboratory_requests)
            ? record.laboratory_requests
            : [];
        if (requests.length === 0) {
            appendField(detailsContent, "Requests", "None");
        } else {
            requests.forEach(request => {
                appendField(
                    detailsContent,
                    `Request #${request.request_id}`,
                    `${request.test_name || "Test"} (${formatDateTime(request.test_date)})`
                );
                (request.results || []).forEach(result => {
                    appendField(
                        detailsContent,
                        `Result #${result.result_id}`,
                        `${result.result || ""} (${formatDateTime(result.result_date)})`
                    );
                });
            });
        }

        appendSection(detailsContent, "Prescriptions");
        const prescriptions = Array.isArray(record.prescriptions)
            ? record.prescriptions
            : [];
        if (prescriptions.length === 0) {
            appendField(detailsContent, "Prescriptions", "None");
        } else {
            prescriptions.forEach(prescription => {
                appendField(
                    detailsContent,
                    `Prescription #${prescription.prescription_id}`,
                    formatDateTime(
                        prescription.prescription_datetime ||
                        prescription.prescription_date
                    )
                );
                (prescription.details || []).forEach(detail => {
                    appendField(
                        detailsContent,
                        detail.medicine_name || `Medicine #${detail.medicine_id}`,
                        `${detail.dosage || ""}; ${detail.frequency || ""}; ${detail.duration || ""}; quantity: ${detail.quantity ?? "Not provided"}`
                    );
                });
            });
        }
    }

    function escapeHtml(value) {
        return String(value == null || value === "" ? "Not recorded" : value)
            .replace(/[&<>"']/g, character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                "\"": "&quot;",
                "'": "&#39;"
            })[character]);
    }

    function summaryMarkup(record) {
        const tableRows = (rows, emptyMessage, columns) => rows.length
            ? rows.map(row => `<tr>${columns.map(column =>
                `<td>${escapeHtml(column(row))}</td>`
            ).join("")}</tr>`).join("")
            : `<tr><td colspan="${columns.length}" class="muted">${escapeHtml(emptyMessage)}</td></tr>`;
        const hasValue = value => value !== null && value !== undefined &&
            String(value).trim() !== "";
        const detailsGrid = entries => {
            const availableEntries = entries.filter(([, value]) => hasValue(value));
            return availableEntries.length
                ? `<div class="summary-grid">${availableEntries.map(([label, value]) =>
                    `<div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(value)}</span></div>`
                ).join("")}</div>`
                : "";
        };
        const paragraphs = entries => entries
            .filter(([, value]) => hasValue(value))
            .map(([label, value]) =>
                `<p><strong>${escapeHtml(label)}</strong><br>${escapeHtml(value)}</p>`
            ).join("");

        const prescriptions = (Array.isArray(record.prescriptions) ? record.prescriptions : [])
            .flatMap(prescription => prescription.details || []);
        const requests = Array.isArray(record.laboratory_requests)
            ? record.laboratory_requests
            : [];
        const labRows = requests.flatMap(request => {
            const results = Array.isArray(request.results) ? request.results : [];
            return results.length
                ? results.map(result => ({
                    investigation: request.test_name,
                    requested: formatDateTime(request.test_date),
                    result: result.result,
                    resultDate: formatDateTime(result.result_date)
                }))
                : [{
                    investigation: request.test_name,
                    requested: formatDateTime(request.test_date),
                    result: "Pending",
                    resultDate: ""
                }];
        });
        const attendingProfessional = record.doctor_name ||
            (hasValue(record.staff_id) ? `Staff #${record.staff_id}` : "");
        const consultationDate = formatDateTime(record.consultation_date);

        return `
            <article class="visit-summary">
                <header class="facility-header">
                    <h1>NAMULONGE HEALTH CENTRE III</h1>
                    <p>Namulonge, Wakiso District, Uganda.</p>
                </header>
                <h2 class="form-title">PATIENT CONSULTATION FORM</h2>
                <section>
                    <h2>Patient Information</h2>
                    ${detailsGrid([
                        ["Patient name", record.patient_name],
                        ["Patient ID", record.patient_id],
                        ["Age", record.age],
                        ["Gender", record.gender]
                    ])}
                </section>
                <section>
                    <h2>Visit Information</h2>
                    ${detailsGrid([
                        ["Consultation ID", record.consultation_id],
                        ["Consultation date and time", consultationDate],
                        ["Visit date and time", formatDateTime(record.visit_date)],
                        ["Attending healthcare professional", attendingProfessional],
                        ["Visit weight", record.visit_weight_kg == null
                            ? ""
                            : `${record.visit_weight_kg} kg`]
                    ])}
                </section>
                ${hasValue(record.reason_for_visit) || hasValue(record.symptoms) ||
                    hasValue(record.referral_information) ? `
                    <section>
                        <h2>Clinical Assessment</h2>
                        ${paragraphs([
                            ["Presenting complaint", record.reason_for_visit],
                            ["Clinical findings", record.symptoms],
                            ["Referral information", record.referral_information]
                        ])}
                    </section>
                ` : ""}
                ${hasValue(record.diagnosis) ? `
                    <section>
                        <h2>Diagnosis</h2>
                        ${paragraphs([["Diagnosis", record.diagnosis]])}
                    </section>
                ` : ""}
                ${hasValue(record.treatment) || prescriptions.length > 0 ? `
                <section>
                    <h2>Treatment and Medication</h2>
                    ${paragraphs([["Treatment / management plan", record.treatment]])}
                    ${prescriptions.length > 0 ? `
                        <table>
                            <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Quantity</th></tr></thead>
                            <tbody>${tableRows(
                                prescriptions,
                                "",
                                [
                                    detail => detail.medicine_name || `Medicine #${detail.medicine_id}`,
                                    detail => detail.dosage,
                                    detail => detail.frequency,
                                    detail => detail.duration,
                                    detail => detail.quantity
                                ]
                            )}</tbody>
                        </table>
                    ` : ""}
                </section>
                ` : ""}
                ${requests.length > 0 ? `
                <section>
                    <h2>Laboratory Investigations</h2>
                    <table>
                        <thead><tr><th>Investigation</th><th>Requested</th><th>Result</th><th>Result date</th></tr></thead>
                        <tbody>${tableRows(
                            labRows,
                            "No laboratory investigations recorded for this visit.",
                            [
                                row => row.investigation,
                                row => row.requested,
                                row => row.result,
                                row => row.resultDate
                            ]
                        )}</tbody>
                    </table>
                </section>
                ` : ""}
                ${hasValue(record.follow_up) ? `
                    <section>
                        <h2>Doctor's Recommendations and Follow-up</h2>
                        ${paragraphs([["Recommendations / follow-up instructions", record.follow_up]])}
                    </section>
                ` : ""}
                <footer class="summary-footer">
                    <div class="professional-signature">
                        <strong>Attending healthcare professional</strong>
                        <span>${hasValue(attendingProfessional)
                            ? escapeHtml(attendingProfessional)
                            : "&nbsp;"}</span>
                        <div class="signature-line">Signature</div>
                    </div>
                    <div class="professional-date">
                        <strong>Consultation date</strong>
                        <span>${hasValue(consultationDate)
                            ? escapeHtml(consultationDate)
                            : "&nbsp;"}</span>
                    </div>
                </footer>
            </article>
        `;
    }

    async function printVisitSummary(record) {
        const printWindow = window.open("", "_blank");
        if (!printWindow) {
            showMessage("Allow pop-ups to print the patient visit summary.", "danger");
            return;
        }

        const markup = summaryMarkup(record);
        printWindow.document.open();
        printWindow.document.write(`<!doctype html>
            <html lang="en"><head><meta charset="utf-8">
            <title>Patient Consultation Form - ${escapeHtml(record.patient_name)}</title>
            <style>
                @page { size: A4 portrait; margin: 16mm; }
                * { box-sizing: border-box; }
                html, body { width: 100%; margin: 0; color: #172b3b; font: 10.5pt Arial, sans-serif; }
                .facility-header { margin-bottom: 8mm; padding-bottom: 4mm; border-bottom: 1px solid #8995a1; text-align: center; }
                .facility-header h1 { margin: 0; color: #172b3b; font-size: 17pt; letter-spacing: 0.3pt; }
                .facility-header p { margin: 2mm 0 0; color: #34495e; font-size: 9.5pt; }
                .form-title { margin: 0 0 7mm; padding: 0 0 3mm; border-bottom: 1px solid #c5cbd1; color: #172b3b; text-align: center; font-size: 13pt; }
                h2 { margin: 0 0 3mm; padding-bottom: 1.5mm; border-bottom: 1px solid #d5dee8; color: #172b3b; font-size: 11.5pt; }
                p { margin: 8px 0; line-height: 1.45; white-space: pre-wrap; }
                section { margin-top: 6mm; break-inside: auto; }
                section h2 { break-after: avoid-page; }
                .summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm 7mm; }
                .summary-grid div { display: flex; flex-direction: column; gap: 1mm; overflow-wrap: anywhere; }
                .summary-grid strong, p strong, .summary-footer strong { color: #34495e; }
                table { width: 100%; margin-top: 2mm; border-collapse: collapse; table-layout: fixed; font-size: 9.5pt; }
                th, td { padding: 2mm; border: 1px solid #b8c0c8; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
                th { color: #172b3b; }
                tr { break-inside: avoid-page; }
                .muted { color: #667788; }
                .summary-footer { display: grid; grid-template-columns: 2fr 1fr; gap: 12mm; align-items: end; margin-top: 12mm; break-inside: avoid-page; }
                .professional-signature, .professional-date { display: flex; flex-direction: column; gap: 2mm; }
                .signature-line { min-height: 16mm; padding-top: 10mm; border-bottom: 1px solid #283746; color: #34495e; text-align: center; }
                @media print { thead { display: table-header-group; } }
            </style></head><body>${markup}</body></html>`);
        printWindow.document.close();
        printWindow.focus();
        window.setTimeout(() => printWindow.print(), 250);
    }

    async function viewConsultation(id, showSummary = false) {
        summaryRecord = null;
        printSummaryButton.disabled = showSummary;
        detailsContent.textContent = showSummary
            ? "Loading patient visit summary..."
            : "Loading consultation details...";
        dialogHeading.textContent = showSummary
            ? "Patient Visit Summary"
            : "Consultation Details";
        printSummaryButton.hidden = !showSummary;
        detailsDialog.showModal();
        try {
            const record = getRecord(await apiRequest(`/consultations/${id}`));
            if (!record || !record.consultation_id) {
                throw new Error("The requested consultation was not returned.");
            }
            summaryRecord = record;
            printSummaryButton.disabled = false;
            if (showSummary) {
                detailsContent.innerHTML = summaryMarkup(record);
            } else {
                renderConsultationDetails(record);
            }
        } catch (error) {
            console.error("Consultation detail loading error:", error);
            printSummaryButton.hidden = true;
            detailsContent.textContent = error.message || "Unable to load consultation details.";
        }
    }

    async function editConsultation(record) {
        consultationId.value = record.consultation_id;
        const patient = patients.find(item =>
            String(item.patient_id) === String(record.patient_id)
        );
        if (patient) {
            await selectPatient(patient, record.visit_id, record.visit_id != null);
        } else {
            patientId.value = String(record.patient_id);
            patientInput.value = `Patient #${record.patient_id}`;
            selectedPatientInput = patientInput.value;
            await loadPatientVisits(
                record.patient_id,
                record.visit_id,
                record.visit_id != null
            );
        }
        staffSelect.value = String(record.staff_id);
        consultationDate.value = toDateTimeLocal(record.consultation_date);
        reason.value = record.reason_for_visit || "";
        referral.value = record.referral_information || "";
        symptoms.value = record.symptoms || "";
        diagnosis.value = record.diagnosis || "";
        treatment.value = record.treatment || "";
        followUp.value = record.follow_up || "";
        formHeading.textContent = "Update Consultation";
        saveButton.textContent = "Update Consultation";
        cancelButton.hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (submissionInProgress) return;

        if (!patientId.value) {
            showMessage("Select a registered patient from the search suggestions.", "danger");
            patientInput.focus();
            renderPatientSuggestions();
            return;
        }
        if (!staffSelect.value) {
            showMessage("Select the attending doctor.", "danger");
            staffSelect.focus();
            return;
        }

        const date = new Date(consultationDate.value);
        if (Number.isNaN(date.getTime())) {
            showMessage("Enter a valid consultation date and time.", "danger");
            consultationDate.focus();
            return;
        }

        const data = {
            patient_id: patientId.value,
            visit_id: visitSelect.value || null,
            staff_id: staffSelect.value,
            consultation_date: `${consultationDate.value}:00`,
            reason_for_visit: reason.value.trim(),
            referral_information: referral.value.trim(),
            symptoms: symptoms.value.trim(),
            diagnosis: diagnosis.value.trim(),
            treatment: treatment.value.trim(),
            follow_up: followUp.value.trim()
        };

        submissionInProgress = true;
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        try {
            if (consultationId.value) {
                await apiRequest(`/consultations/${consultationId.value}`, "PUT", data);
                showMessage("Consultation updated successfully.", "success");
            } else {
                await apiRequest("/consultations", "POST", data);
                showMessage("Consultation saved successfully.", "success");
            }

            resetForm();
            await loadConsultations();
        } catch (error) {
            console.error("Saving consultation error:", error);
            showMessage(error.message || "Unable to save the consultation.", "danger");
        } finally {
            submissionInProgress = false;
            saveButton.disabled = false;
            saveButton.textContent = consultationId.value
                ? "Update Consultation"
                : "Save Consultation";
        }
    });

    function resetForm() {
        form.reset();
        consultationId.value = "";
        patientId.value = "";
        selectedPatientInput = "";
        visitLoadSequence += 1;
        patientVisitRecords = [];
        visitSelect.replaceChildren(new Option("Select a patient first", ""));
        visitSelect.disabled = true;
        visitWeightDisplay.textContent = "Select a patient to load visit measurements.";
        patientSuggestions.replaceChildren();
        hidePatientSuggestions();
        displayPatientDetails(null);
        formHeading.textContent = "Record New Consultation";
        saveButton.textContent = "Save Consultation";
        cancelButton.hidden = true;
        setCurrentDateTime();
    }

    searchInput.addEventListener("input", () => {
        const term = searchInput.value.trim().toLocaleLowerCase();
        const filtered = consultationRecords.filter(record =>
            String(record.consultation_id).toLocaleLowerCase().includes(term) ||
            String(record.patient_id).toLocaleLowerCase().includes(term) ||
            String(record.patient_name || "").toLocaleLowerCase().includes(term)
        );
        displayConsultations(filtered);
    });

    patientInput.addEventListener("input", renderPatientSuggestions);
    patientInput.addEventListener("focus", renderPatientSuggestions);
    patientInput.addEventListener("keydown", event => {
        const options = [...patientSuggestions.querySelectorAll("button[role='option']")];
        const activeIndex = options.indexOf(document.activeElement);

        if (event.key === "ArrowDown" && options.length > 0) {
            event.preventDefault();
            options[(activeIndex + 1) % options.length].focus();
        } else if (event.key === "Enter" && !patientSuggestions.hidden && options.length > 0) {
            event.preventDefault();
            selectPatient(options[0].patientRecord);
        } else if (event.key === "Escape") {
            hidePatientSuggestions();
        }
    });
    visitSelect.addEventListener("change", updateVisitWeightDisplay);
    printSummaryButton.addEventListener("click", () => {
        if (summaryRecord) printVisitSummary(summaryRecord);
    });
    patientSuggestions.addEventListener("keydown", event => {
        const options = [...patientSuggestions.querySelectorAll("button[role='option']")];
        const activeIndex = options.indexOf(document.activeElement);

        if (event.key === "ArrowDown" && options.length > 0) {
            event.preventDefault();
            options[(activeIndex + 1) % options.length].focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (activeIndex <= 0) patientInput.focus();
            else options[activeIndex - 1].focus();
        } else if (event.key === "Escape") {
            hidePatientSuggestions();
            patientInput.focus();
        }
    });
    cancelButton.addEventListener("click", resetForm);
    closeDetailsButton.addEventListener("click", () => detailsDialog.close());
    detailsDialog.addEventListener("click", event => {
        if (event.target === detailsDialog) detailsDialog.close();
    });

    setCurrentDateTime();
    Promise.all([loadPatients(), loadDoctors(), loadConsultations()]);
});
