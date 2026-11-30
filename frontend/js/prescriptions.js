const prescriptionForm = document.getElementById("prescriptionForm");

const prescriptionId = document.getElementById("prescriptionId");
const consultationId = document.getElementById("consultationId");
const medicineId = document.getElementById("medicineId");

const dosage = document.getElementById("dosage");
const frequency = document.getElementById("frequency");
const duration = document.getElementById("duration");
const quantity = document.getElementById("quantity");
const instructions = document.getElementById("instructions");

const prescriptionTableBody = document.getElementById("prescriptionTableBody");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const formMessage = document.getElementById("formMessage");

const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formHeading = document.getElementById("formHeading");

let consultations = [];
let medicines = [];
let prescriptions = [];
let prescriptionDetails = [];
let submissionInProgress = false;
const currentUser = getCurrentUser();
const role = String(currentUser?.role || "").toLowerCase();
const canManagePrescriptions = role === "doctor";
const canShowActions = canManagePrescriptions;
const requestedStatus = new URLSearchParams(window.location.search)
    .get("status")
    ?.toLowerCase();
if (requestedStatus === "pending" || requestedStatus === "completed") {
    statusFilter.value = requestedStatus;
}

prescriptionForm.closest(".content-card").hidden = !canManagePrescriptions;
if (!canShowActions) {
    document.querySelector("#prescriptionTableBody")
        ?.closest("table")
        ?.querySelector("thead th:last-child")
        ?.setAttribute("hidden", "");
}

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

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatPrescriptionDateTime(value) {
    if (!value) return "Not recorded";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Not recorded"
        : new Intl.DateTimeFormat("en-GB", {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
}

function getPrescriptionStatus(prescription) {
    return String(prescription.prescription_status || "").toLowerCase() === "completed"
        ? "Completed"
        : "Pending";
}

function filterPrescriptions() {
    const term = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;
    const filtered = prescriptions.filter(prescription => {
        const details = prescriptionDetails.filter(detail =>
            String(detail.prescription_id) === String(prescription.prescription_id)
        );
        const medicineNames = details.map(detail =>
            medicines.find(item =>
                String(item.medicine_id) === String(detail.medicine_id)
            )?.medicine_name?.toLowerCase() || ""
        );
        const matchesSearch = [
            prescription.prescription_id,
            prescription.consultation_id,
            prescription.patient_name,
            getPrescriptionStatus(prescription),
            formatPrescriptionDateTime(prescription.prescription_datetime),
            ...medicineNames
        ].some(value => String(value ?? "").toLowerCase().includes(term));

        return (!selectedStatus ||
            getPrescriptionStatus(prescription).toLowerCase() === selectedStatus) &&
            matchesSearch;
    });

    displayPrescriptions(filtered);
}


// LOAD REQUIRED DATA
async function loadPrescriptionData() {

    try {

        const [consultationData, medicineData, prescriptionData, detailData] =
            await Promise.all([
                canManagePrescriptions
                    ? apiRequest("/consultations")
                    : Promise.resolve({ data: [] }),
                apiRequest("/medicines"),
                apiRequest("/prescriptions"),
                apiRequest("/prescription-details")
            ]);

        consultations = getRecords(consultationData);
        medicines = getRecords(medicineData);
        prescriptions = getRecords(prescriptionData);
        prescriptionDetails = getRecords(detailData);

        loadConsultationDropdown();
        loadMedicineDropdown();
        filterPrescriptions();

    } catch (error) {

        prescriptionTableBody.innerHTML = `
            <tr>
                <td colspan="11" class="text-danger text-center">
                    Failed to load prescription information: ${error.message}
                </td>
            </tr>
        `;
    }
}


// LOAD CONSULTATIONS DROPDOWN
function loadConsultationDropdown() {

    consultationId.innerHTML = `
        <option value="">Select consultation</option>
    `;

    consultations.forEach(consultation => {

        const option = document.createElement("option");

        option.value = consultation.consultation_id;

        option.textContent =
            `Consultation #${consultation.consultation_id} - ${consultation.patient_name || `Patient #${consultation.patient_id}`} - ${consultation.doctor_name || `Doctor #${consultation.staff_id}`}`;

        consultationId.appendChild(option);
    });
}


// LOAD MEDICINES DROPDOWN
function loadMedicineDropdown() {

    medicineId.innerHTML = `
        <option value="">Select medicine</option>
    `;

    medicines.forEach(medicine => {

        const option = document.createElement("option");

        option.value = medicine.medicine_id;
        option.textContent = medicine.medicine_name;

        medicineId.appendChild(option);
    });
}


// DISPLAY PRESCRIPTIONS
function displayPrescriptions(data = prescriptions) {

    if (!data || data.length === 0) {

        prescriptionTableBody.innerHTML = `
            <tr>
                <td colspan="11" class="text-center">
                    No prescriptions recorded.
                </td>
            </tr>
        `;

        return;
    }

    prescriptionTableBody.innerHTML = data.map(prescription => {

        const details = prescriptionDetails.filter(
            detail =>
                String(detail.prescription_id) ===
                String(prescription.prescription_id)
        );
        const status = getPrescriptionStatus(prescription);
        const statusBadge = `<span class="badge ${status === "Completed"
            ? "bg-success"
            : "bg-warning text-dark"}">${status}</span>`;

        if (details.length === 0) {
            return `
                <tr>
                    <td>${prescription.prescription_id}</td>
                    <td>Consultation #${prescription.consultation_id} - ${escapeHtml(prescription.patient_name || `Patient #${prescription.patient_id || "?"}`)}</td>
                    <td>${escapeHtml(formatPrescriptionDateTime(prescription.prescription_datetime))}</td>
                    <td>${statusBadge}</td>
                    <td colspan="6">No prescription details found</td>
                    <td ${canShowActions ? "" : "hidden"}></td>
                </tr>
            `;
        }

        return details.map(detail => {

            const medicine = medicines.find(
                item =>
                    String(item.medicine_id) === String(detail.medicine_id)
            );

            return `
                <tr>
                    <td>${prescription.prescription_id}</td>
                    <td>Consultation #${prescription.consultation_id} - ${prescription.patient_name || `Patient #${prescription.patient_id || "?"}`}</td>
                    <td>${escapeHtml(formatPrescriptionDateTime(prescription.prescription_datetime))}</td>
                    <td>${statusBadge}</td>
                    <td>${medicine ? escapeHtml(medicine.medicine_name) : "Unknown medicine"}</td>
                    <td>${escapeHtml(detail.dosage || "-")}</td>
                    <td>${escapeHtml(detail.frequency || "-")}</td>
                    <td>${escapeHtml(detail.duration || "-")}</td>
                    <td>${detail.quantity ?? "-"}</td>
                    <td>${escapeHtml(detail.instructions || "-")}</td>
                    <td ${canShowActions ? "" : "hidden"}>
                        ${canManagePrescriptions ? `<button class="btn btn-sm btn-warning"
                            onclick="editPrescription(
                                ${prescription.prescription_id},
                                ${detail.detail_id ?? detail.prescription_detail_id}
                            )">
                            Edit
                        </button>` : ""}
                    </td>
                </tr>
            `;

        }).join("");

    }).join("");
}


// SAVE PRESCRIPTION
prescriptionForm.addEventListener("submit", async function (event) {

    event.preventDefault();
    if (submissionInProgress) return;

    const selectedConsultation = consultations.find(
        item => String(item.consultation_id) === String(consultationId.value)
    );

    const prescriptionData = {
        consultation_id: consultationId.value,
        staff_id: selectedConsultation?.staff_id,
        prescription_date: new Date().toISOString()
    };

    const detailData = {
        medicine_id: medicineId.value,
        dosage: dosage.value.trim(),
        frequency: frequency.value.trim(),
        duration: duration.value.trim(),
        quantity: Number(quantity.value),
        instructions: instructions.value.trim()
    };

    try {
        submissionInProgress = true;
        saveButton.disabled = true;

        if (prescriptionId.value) {

            const detailId = prescriptionId.dataset.detailId;

            await apiRequest(
                `/prescription-details/${detailId}`,
                "PUT",
                {
                    ...detailData,
                    prescription_id: prescriptionId.value
                }
            );

            showMessage("Prescription updated successfully.", "success");

        } else {
            if (!prescriptionData.staff_id) {
                throw new Error(
                    "The selected consultation is not linked to a staff member."
                );
            }

            const newPrescription = await apiRequest(
                "/prescriptions",
                "POST",
                {
                    ...prescriptionData,
                    details: [detailData]
                }
            );
            const createdPrescription = getRecord(newPrescription);

            if (!createdPrescription?.prescription_id) {
                throw new Error("The API did not return the saved prescription ID.");
            }

            showMessage("Prescription recorded successfully.", "success");
        }

        resetForm();
        await loadPrescriptionData();

    } catch (error) {

        showMessage(error.message, "danger");
    } finally {
        submissionInProgress = false;
        saveButton.disabled = false;
    }
});


// EDIT PRESCRIPTION DETAIL
function editPrescription(prescriptionIdValue, detailId) {

    const prescription = prescriptions.find(
        item =>
            String(item.prescription_id) === String(prescriptionIdValue)
    );

    const detail = prescriptionDetails.find(
        item =>
            String(item.detail_id ?? item.prescription_detail_id) === String(detailId)
    );

    if (!prescription || !detail) return;

    prescriptionId.value = prescription.prescription_id;
    prescriptionId.dataset.detailId =
        detail.detail_id ?? detail.prescription_detail_id;

    consultationId.value = prescription.consultation_id;
    medicineId.value = detail.medicine_id;

    dosage.value = detail.dosage || "";
    frequency.value = detail.frequency || "";
    duration.value = detail.duration || "";
    quantity.value = detail.quantity ?? "";
    instructions.value = detail.instructions || "";

    formHeading.textContent = "Update Prescription";
    saveButton.textContent = "Update Prescription";
    cancelButton.hidden = false;

    window.scrollTo({ top: 0, behavior: "smooth" });
}


// DELETE PRESCRIPTION DETAIL
async function deletePrescriptionDetail(id) {

    if (!confirm("Are you sure you want to delete this prescription detail?")) {
        return;
    }

    try {

        await apiRequest(`/prescription-details/${id}`, "DELETE");

        showMessage("Prescription detail deleted successfully.", "success");

        await loadPrescriptionData();

    } catch (error) {

        showMessage(error.message, "danger");
    }
}


// RESET FORM
function resetForm() {

    prescriptionForm.reset();

    prescriptionId.value = "";
    delete prescriptionId.dataset.detailId;

    formHeading.textContent = "Record Prescription";
    saveButton.textContent = "Save Prescription";
    cancelButton.hidden = true;
}

cancelButton.addEventListener("click", resetForm);


// SEARCH AND FILTER PRESCRIPTIONS
searchInput.addEventListener("input", filterPrescriptions);
statusFilter.addEventListener("change", filterPrescriptions);


// DISPLAY MESSAGES
function showMessage(message, type) {

    formMessage.innerHTML = `
        <div class="alert alert-${type}">
            ${String(message).replace(/[&<>\"']/g, character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                "\"": "&quot;",
                "'": "&#39;"
            })[character])}
        </div>
    `;

    setTimeout(() => {
        formMessage.innerHTML = "";
    }, 4000);
}


// INITIAL LOAD
loadPrescriptionData();