const medicineForm = document.getElementById("medicineForm");
const medicineId = document.getElementById("medicineId");
const medicineName = document.getElementById("medicineName");
const description = document.getElementById("description");
const quantityInStock = document.getElementById("quantityInStock");

const medicineTableBody = document.getElementById("medicineTableBody");
const searchInput = document.getElementById("searchInput");
const formMessage = document.getElementById("formMessage");

const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formHeading = document.getElementById("formHeading");
let medicines = [];

const canManageMedicines =
    String(getCurrentUser()?.role || "").toLowerCase() === "pharmacist";

if (!canManageMedicines) {
    medicineForm.closest(".content-card").hidden = true;
    document.querySelector("#medicineTableBody")
        ?.closest("table")
        ?.querySelector("thead th:last-child")
        ?.setAttribute("hidden", "");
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

function getRecords(response) {
    const records = Array.isArray(response) ? response : response?.data;

    if (!Array.isArray(records)) {
        throw new Error("The API returned an invalid medicines response.");
    }

    return records;
}

// LOAD MEDICINES
async function loadMedicines() {
    try {
        medicines = getRecords(await apiRequest("/medicines"));
        displayMedicines(medicines);
    } catch (error) {
        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="${canManageMedicines ? 5 : 4}" class="text-danger text-center">
                    ${escapeHtml(error.message)}
                </td>
            </tr>
        `;
    }
}


// DISPLAY MEDICINES
function displayMedicines(data) {

    if (!data || data.length === 0) {
        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="${canManageMedicines ? 5 : 4}" class="text-center">
                    No medicines registered.
                </td>
            </tr>
        `;
        return;
    }

    medicineTableBody.innerHTML = data.map(medicine => `
        <tr>
            <td>${escapeHtml(medicine.medicine_id)}</td>
            <td>${escapeHtml(medicine.medicine_name)}</td>
            <td>${escapeHtml(medicine.description || "-")}</td>
            <td>${escapeHtml(medicine.quantity_in_stock ?? 0)}</td>
            ${canManageMedicines ? `
                <td class="text-nowrap">
                    <button class="btn btn-sm btn-warning" onclick="editMedicine(${Number(medicine.medicine_id)})">Edit</button>
                </td>
            ` : ""}
        </tr>
    `).join("");
}


// REGISTER OR UPDATE MEDICINE
medicineForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const data = {
        medicine_name: medicineName.value.trim(),
        description: description.value.trim(),
        quantity_in_stock: Number(quantityInStock.value)
    };

    if (!Number.isSafeInteger(data.quantity_in_stock) ||
        data.quantity_in_stock < 0 || data.quantity_in_stock > 2147483647) {
        showMessage("Available quantity must be a whole number from 0 to 2,147,483,647.", "danger");
        return;
    }

    try {

        if (medicineId.value) {

            await apiRequest(
                `/medicines/${medicineId.value}`,
                "PUT",
                data
            );

            showMessage("Medicine updated successfully.", "success");

        } else {

            await apiRequest("/medicines", "POST", data);

            showMessage("Medicine registered successfully.", "success");
        }

        resetForm();
        await loadMedicines();

    } catch (error) {
        showMessage(error.message, "danger");
    }
});


// EDIT MEDICINE
function editMedicine(id) {

    const medicine = medicines.find(
        item => String(item.medicine_id) === String(id)
    );

    if (!medicine) return;

    medicineId.value = medicine.medicine_id;
    medicineName.value = medicine.medicine_name;
    description.value = medicine.description || "";
    quantityInStock.value = medicine.quantity_in_stock ?? 0;

    formHeading.textContent = "Update Medicine";
    saveButton.textContent = "Update Medicine";
    cancelButton.hidden = false;

    window.scrollTo({ top: 0, behavior: "smooth" });
}


// DELETE MEDICINE
async function deleteMedicine(id) {

    if (!confirm("Are you sure you want to delete this medicine?")) {
        return;
    }

    try {

        await apiRequest(`/medicines/${id}`, "DELETE");

        showMessage("Medicine deleted successfully.", "success");

        await loadMedicines();

    } catch (error) {
        showMessage(
            "Unable to delete medicine. It may be linked to existing prescriptions.",
            "danger"
        );
    }
}


// RESET FORM
function resetForm() {

    medicineForm.reset();
    medicineId.value = "";
    quantityInStock.value = 0;

    formHeading.textContent = "Register Medicine";
    saveButton.textContent = "Save Medicine";
    cancelButton.hidden = true;
}

cancelButton.addEventListener("click", resetForm);


// SEARCH MEDICINES
searchInput.addEventListener("input", function () {

    const term = searchInput.value.toLowerCase();

    const filtered = medicines.filter(medicine =>
        String(medicine.medicine_id).includes(term) ||
        (medicine.medicine_name || "").toLowerCase().includes(term) ||
        (medicine.description || "").toLowerCase().includes(term)
    );

    displayMedicines(filtered);
});


// DISPLAY MESSAGES
function showMessage(message, type) {

    formMessage.innerHTML = `
        <div class="alert alert-${type}">
            ${message}
        </div>
    `;

    setTimeout(() => {
        formMessage.innerHTML = "";
    }, 4000);
}

window.editMedicine = editMedicine;

// INITIAL LOAD
loadMedicines();