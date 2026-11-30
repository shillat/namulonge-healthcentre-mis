const dispensingForm = document.getElementById("dispensingForm");
const dispensingId = document.getElementById("dispensingId");
const prescriptionId = document.getElementById("prescriptionId");
const prescriptionDetailId = document.getElementById("prescriptionDetailId");
const medicineQuantityHelp = document.getElementById("medicineQuantityHelp");
const staffId = document.getElementById("staffId");
const quantityDispensed = document.getElementById("quantityDispensed");
const dispensingTableBody = document.getElementById("dispensingTableBody");
const searchInput = document.getElementById("searchInput");
const formMessage = document.getElementById("formMessage");
const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formHeading = document.getElementById("formHeading");

let prescriptions = [];
let staffMembers = [];
let dispensingRecords = [];
let prescriptionDetails = [];
let medicines = [];
let submissionInProgress = false;
const currentUser = getCurrentUser();
const role = String(currentUser?.role || "").toLowerCase();
const canManageDispensing = role === "pharmacist";

if (role === "administrator") {
    dispensingForm.closest(".content-card").hidden = true;
    dispensingTableBody.closest("table")
        .querySelector("thead th:last-child")
        .hidden = true;
}

function getRecords(response) {
    const records = Array.isArray(response) ? response : response?.data;
    if (!Array.isArray(records)) {
        throw new Error("The API returned an invalid records response.");
    }
    return records;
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

function getPrescriptionDetails(prescriptionIdValue) {
    return prescriptionDetails.filter(detail =>
        String(detail.prescription_id) === String(prescriptionIdValue)
    );
}

function getDispensedQuantity(detailId, excludedDispensingId = null) {
    return dispensingRecords
        .filter(record =>
            String(record.prescription_detail_id) === String(detailId) &&
            String(record.dispensing_id) !== String(excludedDispensingId)
        )
        .reduce((total, record) => total + Number(record.quantity_dispensed || 0), 0);
}

function getAvailableStock(medicine, excludedDispensingId = null) {
    const excludedRecord = dispensingRecords.find(record =>
        String(record.dispensing_id) === String(excludedDispensingId) &&
        String(record.medicine_id) === String(medicine.medicine_id)
    );
    return Number(medicine.quantity_in_stock || 0) +
        Number(excludedRecord?.quantity_dispensed || 0);
}

function getPrescriptionStatus(prescriptionIdValue, excludedDispensingId = null) {
    const hasLegacyDispensing = dispensingRecords.some(record =>
        String(record.prescription_id) === String(prescriptionIdValue) &&
        !record.prescription_detail_id &&
        String(record.dispensing_id) !== String(excludedDispensingId)
    );
    if (hasLegacyDispensing) return "Completed";

    const details = getPrescriptionDetails(prescriptionIdValue);
    if (details.length === 0) return "Pending";

    const remaining = details.map(detail =>
        Number(detail.quantity) - getDispensedQuantity(detail.detail_id, excludedDispensingId)
    );
    if (remaining.every((quantity, index) =>
        Number(details[index].quantity) > 0 && quantity <= 0
    )) return "Completed";
    return "Pending";
}

function getPatientDescription(prescription) {
    return prescription.patient_name
        ? `${prescription.patient_name} (#${prescription.patient_id})`
        : `Patient #${prescription.patient_id ?? "unknown"}`;
}

function getPrescriptionLabel(prescription, excludedDispensingId = null) {
    return `Prescription #${prescription.prescription_id} - ${getPatientDescription(prescription)} - ${formatPrescriptionDateTime(prescription.prescription_datetime)} (${getPrescriptionStatus(prescription.prescription_id, excludedDispensingId)})`;
}

async function loadDispensingData() {
    try {
        const [prescriptionData, staffData, dispensingData, detailData, medicineData] =
            await Promise.all([
                apiRequest("/prescriptions"),
                role === "administrator"
                    ? apiRequest("/staff")
                    : Promise.resolve({
                        data: currentUser?.staff_id
                            ? [{
                                staff_id: currentUser.staff_id,
                                staff_name: currentUser.username,
                                role: currentUser.role
                            }]
                            : []
                    }),
                apiRequest("/dispensing"),
                apiRequest("/prescription-details"),
                apiRequest("/medicines")
            ]);

        prescriptions = getRecords(prescriptionData);
        staffMembers = getRecords(staffData);
        dispensingRecords = getRecords(dispensingData);
        prescriptionDetails = getRecords(detailData);
        medicines = getRecords(medicineData);

        loadPrescriptionDropdown();
        loadStaffDropdown();
        displayDispensingRecords();
    } catch (error) {
        console.error("Dispensing data loading error:", error);
        dispensingTableBody.innerHTML = `
            <tr>
                <td colspan="10" class="text-danger text-center">
                    Failed to load records: ${escapeHtml(error.message)}
                </td>
            </tr>
        `;
        showMessage(`Failed to load dispensing data: ${error.message}`, "danger");
    }
}

function loadPrescriptionDropdown(excludedDispensingId = null) {
    const selectedValue = prescriptionId.value;
    prescriptionId.replaceChildren(new Option("Select prescription", ""));

    prescriptions
        .filter(prescription =>
            getPrescriptionDetails(prescription.prescription_id).length > 0 &&
            getPrescriptionStatus(
                prescription.prescription_id,
                excludedDispensingId
            ) !== "Completed"
        )
        .forEach(prescription => {
            const option = new Option(
                getPrescriptionLabel(prescription, excludedDispensingId),
                prescription.prescription_id
            );
            prescriptionId.appendChild(option);
        });

    if ([...prescriptionId.options].some(option => option.value === selectedValue)) {
        prescriptionId.value = selectedValue;
    }

    if (prescriptionId.value) {
        loadPrescribedMedicineDropdown(excludedDispensingId);
    } else {
        loadPrescribedMedicineDropdown(excludedDispensingId);
    }
}

function loadPrescribedMedicineDropdown(excludedDispensingId = null) {
    const selectedDetailId = prescriptionDetailId.value;
    prescriptionDetailId.replaceChildren(new Option(
        prescriptionId.value ? "Select prescribed medicine" : "Select prescription first",
        ""
    ));
    prescriptionDetailId.disabled = !prescriptionId.value;

    if (!prescriptionId.value) {
        medicineQuantityHelp.textContent = "";
        quantityDispensed.removeAttribute("max");
        return;
    }

    getPrescriptionDetails(prescriptionId.value).forEach(detail => {
        const medicine = medicines.find(item =>
            String(item.medicine_id) === String(detail.medicine_id)
        );
        const prescribedQuantity = Number(detail.quantity);
        const dispensedQuantity = getDispensedQuantity(detail.detail_id, excludedDispensingId);
        const remaining = prescribedQuantity - dispensedQuantity;
        if (remaining <= 0) return;

        const instructions = [detail.dosage, detail.frequency, detail.duration]
            .filter(Boolean)
            .join(", ");
        const available = medicine
            ? getAvailableStock(medicine, excludedDispensingId)
            : 0;
        const label = `${medicine?.medicine_name || `Medicine #${detail.medicine_id}`} - ${instructions || "No instructions"} (prescribed ${prescribedQuantity}, remaining ${remaining}, stock ${available})`;
        prescriptionDetailId.appendChild(new Option(label, detail.detail_id));
    });

    if ([...prescriptionDetailId.options].some(option => option.value === selectedDetailId)) {
        prescriptionDetailId.value = selectedDetailId;
    }
    updateQuantityLimit(excludedDispensingId);
}

function updateQuantityLimit(excludedDispensingId = null) {
    const detail = prescriptionDetails.find(item =>
        String(item.detail_id) === String(prescriptionDetailId.value)
    );
    if (!detail) {
        medicineQuantityHelp.textContent = "";
        quantityDispensed.removeAttribute("max");
        return;
    }

    const remaining = Number(detail.quantity) -
        getDispensedQuantity(detail.detail_id, excludedDispensingId);
    const medicine = medicines.find(item =>
        String(item.medicine_id) === String(detail.medicine_id)
    );
    const available = medicine
        ? getAvailableStock(medicine, excludedDispensingId)
        : 0;
    quantityDispensed.max = String(Math.min(remaining, available));
    medicineQuantityHelp.textContent =
        `${remaining} unit(s) remain prescribed; ${available} unit(s) currently in stock.`;
}

function loadStaffDropdown() {
    staffId.replaceChildren(new Option("Select pharmacist", ""));
    staffMembers
        .filter(member => String(member.role || "").toLowerCase() === "pharmacist")
        .forEach(member => staffId.appendChild(
            new Option(member.staff_name, member.staff_id)
        ));

    if (role === "pharmacist") {
        if (!currentUser?.staff_id) {
            throw new Error("Your account is not linked to a staff record.");
        }
        staffId.value = String(currentUser.staff_id);
        staffId.disabled = true;
    }
}

function displayDispensingRecords(data = dispensingRecords) {
    if (!data || data.length === 0) {
        dispensingTableBody.innerHTML = `
            <tr>
                <td colspan="10" class="text-center">No dispensing records found.</td>
            </tr>
        `;
        return;
    }

    dispensingTableBody.innerHTML = data.map(record => {
        const legacyRecord = !record.prescription_detail_id;
        const pharmacist = record.pharmacist_name || staffMembers.find(member =>
            String(member.staff_id) === String(record.staff_id)
        )?.staff_name || record.staff_id;
        const patient = record.patient_name
            ? `${record.patient_name} (#${record.patient_id})`
            : record.patient_id
                ? `Patient #${record.patient_id}`
                : "—";
        const medicine = record.medicine_name ||
            (record.medicine_id ? `Medicine #${record.medicine_id}` : "Not recorded");
        const status = record.prescription_status || "Unknown";
        const editButton = canManageDispensing && !legacyRecord
            ? `<button class="btn btn-sm btn-warning" onclick="editDispensing(${Number(record.dispensing_id)})">Edit</button>`
            : "";

        return `
            <tr>
                <td>${escapeHtml(record.dispensing_id)}</td>
                <td>${escapeHtml(record.prescription_id)}</td>
                <td>${escapeHtml(formatPrescriptionDateTime(record.prescription_datetime))}</td>
                <td>${escapeHtml(patient)}</td>
                <td>${escapeHtml(medicine)}</td>
                <td>${escapeHtml(pharmacist)}</td>
                <td>${legacyRecord ? "Not recorded" : escapeHtml(record.quantity_dispensed)}</td>
                <td>${record.dispensing_date
                ? escapeHtml(new Date(record.dispensing_date).toLocaleDateString())
                : "—"}</td>
                <td>${escapeHtml(status)}</td>
                <td class="text-nowrap" ${canManageDispensing ? "" : "hidden"}>${editButton}</td>
            </tr>
        `;
    }).join("");
}

prescriptionId.addEventListener("change", () => {
    prescriptionDetailId.value = "";
    loadPrescribedMedicineDropdown(dispensingId.value || null);
});

prescriptionDetailId.addEventListener("change", () => {
    updateQuantityLimit(dispensingId.value || null);
});

quantityDispensed.addEventListener("input", () => {
    quantityDispensed.setCustomValidity(
        quantityDispensed.validity.rangeOverflow
            ? `Quantity cannot exceed ${quantityDispensed.max}.`
            : ""
    );
});

dispensingForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (submissionInProgress) return;

    const detail = prescriptionDetails.find(item =>
        String(item.detail_id) === String(prescriptionDetailId.value)
    );
    const actualQuantity = Number(quantityDispensed.value);
    const remaining = detail
        ? Number(detail.quantity) -
          getDispensedQuantity(detail.detail_id, dispensingId.value || null)
        : 0;
    const medicine = detail && medicines.find(item =>
        String(item.medicine_id) === String(detail.medicine_id)
    );
    const availableStock = medicine
        ? getAvailableStock(medicine, dispensingId.value || null)
        : 0;
    if (!prescriptionId.value || !detail || !medicine ||
        !staffId.value || !Number.isSafeInteger(actualQuantity) ||
        actualQuantity < 1 || actualQuantity > remaining ||
        actualQuantity > availableStock) {
        showMessage(
            "Select a prescribed medicine and pharmacist, then enter a whole quantity within the remaining prescribed amount and available stock.",
            "danger"
        );
        return;
    }

    const data = {
        prescription_id: prescriptionId.value,
        prescription_detail_id: detail.detail_id,
        medicine_id: medicine.medicine_id,
        staff_id: staffId.value,
        quantity_dispensed: actualQuantity,
        dispensing_date: new Date().toISOString().slice(0, 10)
    };

    submissionInProgress = true;
    saveButton.disabled = true;
    try {
        if (dispensingId.value) {
            await apiRequest(`/dispensing/${dispensingId.value}`, "PUT", data);
            showMessage("Dispensing record updated successfully.", "success");
        } else {
            await apiRequest("/dispensing", "POST", data);
            showMessage("Dispensing record saved successfully.", "success");
        }
        resetForm();
        await loadDispensingData();
    } catch (error) {
        showMessage(error.message, "danger");
    } finally {
        submissionInProgress = false;
        saveButton.disabled = false;
    }
});

function editDispensing(id) {
    const record = dispensingRecords.find(item =>
        String(item.dispensing_id) === String(id)
    );
    if (!record?.prescription_detail_id) {
        showMessage("Historical records without item-level details cannot be edited.", "warning");
        return;
    }

    dispensingId.value = record.dispensing_id;
    prescriptionId.value = String(record.prescription_id);
    loadPrescriptionDropdown(record.dispensing_id);
    prescriptionId.value = String(record.prescription_id);
    loadPrescribedMedicineDropdown(record.dispensing_id);
    prescriptionDetailId.value = String(record.prescription_detail_id);
    updateQuantityLimit(record.dispensing_id);
    staffId.value = String(record.staff_id);
    quantityDispensed.value = record.quantity_dispensed;
    formHeading.textContent = "Update Dispensing Record";
    saveButton.textContent = "Update Record";
    cancelButton.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteDispensing(id) {
    if (!confirm("Are you sure you want to delete this dispensing record?")) return;
    try {
        await apiRequest(`/dispensing/${id}`, "DELETE");
        showMessage("Dispensing record deleted successfully.", "success");
        await loadDispensingData();
    } catch (error) {
        showMessage(error.message, "danger");
    }
}

function resetForm() {
    dispensingForm.reset();
    dispensingId.value = "";
    prescriptionId.value = "";
    prescriptionDetailId.replaceChildren(new Option("Select prescription first", ""));
    prescriptionDetailId.disabled = true;
    medicineQuantityHelp.textContent = "";
    quantityDispensed.removeAttribute("max");
    quantityDispensed.setCustomValidity("");
    formHeading.textContent = "Record Dispensing";
    saveButton.textContent = "Save Dispensing Record";
    cancelButton.hidden = true;
    if (role === "pharmacist" && currentUser?.staff_id) {
        staffId.value = String(currentUser.staff_id);
    }
    loadPrescriptionDropdown();
}

function showMessage(message, type) {
    formMessage.textContent = message;
    formMessage.className = `mt-3 alert alert-${type}`;
}

cancelButton.addEventListener("click", resetForm);

searchInput.addEventListener("input", () => {
    const term = searchInput.value.trim().toLowerCase();
    displayDispensingRecords(dispensingRecords.filter(record => [
        record.dispensing_id,
        record.prescription_id,
        record.patient_id,
        record.patient_name,
        record.medicine_name,
        record.quantity_dispensed,
        record.pharmacist_name,
        record.prescription_status
    ].some(value => String(value ?? "").toLowerCase().includes(term))));
});

window.editDispensing = editDispensing;
window.deleteDispensing = deleteDispensing;

loadDispensingData();
