document.addEventListener("DOMContentLoaded", () => {
    const patientForm = document.getElementById("patientForm");
    const tableBody = document.getElementById("patientsTableBody");
    const searchInput = document.getElementById("searchInput");
    const registrationStartDateInput =
        document.getElementById("registrationStartDate");
    const registrationEndDateInput =
        document.getElementById("registrationEndDate");
    const clearRegistrationDateFilter =
        document.getElementById("clearRegistrationDateFilter");
    const patientCount = document.getElementById("patientCount");
    const saveButton = document.getElementById("saveButton");
    const cancelEditButton = document.getElementById("cancelEditButton");
    const messageArea = document.getElementById("messageArea");
    const visitCard = document.getElementById("patientVisitCard");
    const visitForm = document.getElementById("patientVisitForm");
    const visitPatientSelect = document.getElementById("visitPatientId");
    const visitWeightInput = document.getElementById("visitWeightKg");
    const checkInButton = document.getElementById("checkInButton");
    const visitMessageArea = document.getElementById("visitMessageArea");

    if (!patientForm || !tableBody || !searchInput || !patientCount || !saveButton ||
        !registrationStartDateInput || !registrationEndDateInput ||
        !clearRegistrationDateFilter) {
        return;
    }

    let patients = [];
    let submissionInProgress = false;
    let visitSubmissionInProgress = false;
    const user = getCurrentUser();
    const role = String(user?.role || "").toLowerCase();
    const canRegisterPatients = role === "receptionist";
    const canEditPatients = role === "receptionist";
    const canDeletePatients = role === "administrator";
    const canShowPatientActions = canEditPatients || canDeletePatients;

    if (!canRegisterPatients) {
        patientForm.closest(".content-card").hidden = true;
    }
    if (role !== "receptionist") {
        if (visitCard) visitCard.hidden = true;
    }
    if (!canShowPatientActions) {
        const actionsHeading = document.querySelector("#patientsTableBody")
            ?.closest("table")
            ?.querySelector("thead th:last-child");
        if (actionsHeading) actionsHeading.hidden = true;
    }

    function populateVisitPatientOptions() {
        if (!visitPatientSelect) return;
        const selectedPatientId = visitPatientSelect.value;
        visitPatientSelect.replaceChildren(new Option("Select registered patient", ""));
        patients.forEach(patient => {
            visitPatientSelect.add(new Option(
                `#${patient.patient_id} - ${patient.patient_name}`,
                patient.patient_id
            ));
        });
        if (patients.some(patient => String(patient.patient_id) === selectedPatientId)) {
            visitPatientSelect.value = selectedPatientId;
        }
    }

    function getPatients(response) {
        const data = Array.isArray(response) ? response : response?.data;

        if (!Array.isArray(data)) {
            throw new Error("The patient list response was invalid.");
        }

        return data;
    }

    function getRegistrationDateKey(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function formatRegistrationDate(value) {
        if (!value) return "Not recorded";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? "Not recorded"
            : new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium",
                timeStyle: "short"
            }).format(date);
    }

    function showMessage(message, type = "success") {
        if (!messageArea) return;

        const alert = document.createElement("div");
        alert.className = `alert alert-${type} alert-dismissible fade show`;
        alert.setAttribute("role", "alert");
        alert.append(document.createTextNode(message));

        const closeButton = document.createElement("button");
        closeButton.type = "button";
        closeButton.className = "btn-close";
        closeButton.setAttribute("data-bs-dismiss", "alert");
        closeButton.setAttribute("aria-label", "Close");
        alert.appendChild(closeButton);

        messageArea.replaceChildren(alert);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function displayPatients() {
        const searchTerm = searchInput.value.trim().toLocaleLowerCase();
        const startDate = registrationStartDateInput.value;
        const endDate = registrationEndDateInput.value;
        if (startDate && endDate && startDate > endDate) {
            tableBody.replaceChildren();
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = canShowPatientActions ? 12 : 11;
            cell.className = "text-center text-danger py-4";
            cell.textContent = "The end date must be on or after the start date.";
            patientCount.textContent = "Invalid registration date range.";
            return;
        }

        const filteredPatients = patients.filter(patient => {
            const registrationDate = getRegistrationDateKey(
                patient.registration_date
            );
            const matchesRegistrationDate =
                (!startDate || (registrationDate && registrationDate >= startDate)) &&
                (!endDate || (registrationDate && registrationDate <= endDate));
            const matchesIdentity =
                String(patient.patient_id ?? "").toLocaleLowerCase().includes(searchTerm) ||
                String(patient.patient_name ?? "").toLocaleLowerCase().includes(searchTerm);

            const matchesDetails = [
                patient.age,
                patient.gender,
                patient.contact,
                patient.address,
                patient.next_of_kin,
                patient.next_of_kin_relationship,
                patient.next_of_kin_contact
            ].some(value =>
                String(value ?? "").toLocaleLowerCase().includes(searchTerm)
            );

            return matchesRegistrationDate && (matchesIdentity || matchesDetails);
        });

        tableBody.replaceChildren();
        patientCount.textContent =
            `Total registered patients: ${filteredPatients.length}`;

        if (filteredPatients.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = canShowPatientActions ? 12 : 11;
            cell.className = "text-center text-muted py-4";
            cell.textContent = searchTerm
                ? "No patients match your search."
                : "No patient records found.";
            return;
        }

        filteredPatients.forEach(patient => {
            const row = tableBody.insertRow();

            [
                patient.patient_id ?? "—",
                patient.patient_name,
                formatRegistrationDate(patient.registration_date),
                patient.age,
                patient.gender,
                patient.visit_weight_kg == null
                    ? "—"
                    : `${patient.visit_weight_kg} kg`,
                patient.contact || "—",
                patient.address || "—",
                patient.next_of_kin || "—",
                patient.next_of_kin_relationship || "—",
                patient.next_of_kin_contact || "—"
            ].forEach(value => {
                row.insertCell().textContent = value ?? "—";
            });

            if (canShowPatientActions) {
                const actionCell = row.insertCell();
                if (canEditPatients) {
                    const editButton = document.createElement("button");
                    editButton.type = "button";
                    editButton.className = "btn btn-sm btn-outline-primary edit-btn";
                    editButton.dataset.id = patient.patient_id;
                    editButton.textContent = "Edit";
                    actionCell.appendChild(editButton);
                }
                if (canDeletePatients) {
                    const deleteButton = document.createElement("button");
                    deleteButton.type = "button";
                    deleteButton.className = "btn btn-sm btn-outline-danger delete-btn";
                    deleteButton.dataset.id = patient.patient_id;
                    deleteButton.textContent = "Delete";
                    actionCell.appendChild(deleteButton);
                }
            }
        });
    }

    async function loadPatients() {
        try {
            const response = await apiRequest("/patients");
            patients = getPatients(response);
            populateVisitPatientOptions();
            displayPatients();
            return true;
        } catch (error) {
            console.error("Patient loading error:", error);

            if (patients.length > 0) {
                displayPatients();
            } else {
                tableBody.replaceChildren();
                const row = tableBody.insertRow();
                const cell = row.insertCell();
                cell.colSpan = canShowPatientActions ? 12 : 11;
                cell.className = "text-center text-danger py-4";
                cell.textContent = "Failed to load patient records.";
                patientCount.textContent = "Unable to load records.";
            }

            return false;
        }
    }

    function updatePatientList(patient) {
        if (!patient || patient.patient_id == null) return;

        const existingIndex = patients.findIndex(
            item => String(item.patient_id) === String(patient.patient_id)
        );

        if (existingIndex === -1) {
            patients.unshift(patient);
        } else {
            patients[existingIndex] = patient;
        }

        displayPatients();
    }

    function resetForm() {
        patientForm.reset();
        document.getElementById("patientId").value = "";
        document.getElementById("weightKg").disabled = false;
        saveButton.innerHTML = '<i class="bi bi-save"></i> Register Patient';

        if (cancelEditButton) {
            cancelEditButton.style.display = "none";
        }
    }

    patientForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (submissionInProgress) return;

        const patientId = document.getElementById("patientId").value;
        const patientData = {
            patient_name: document.getElementById("patient_name").value.trim(),
            age: Number(document.getElementById("age").value),
            gender: document.getElementById("gender").value,
            address: document.getElementById("address").value.trim(),
            contact: document.getElementById("contact").value.trim(),
            next_of_kin: document.getElementById("next_of_kin").value.trim(),
            next_of_kin_relationship: document
                .getElementById("next_of_kin_relationship").value.trim(),
            next_of_kin_contact: document
                .getElementById("next_of_kin_contact").value.trim(),
            weight_kg: document.getElementById("weightKg").value
                ? Number(document.getElementById("weightKg").value)
                : null
        };

        if (!patientData.patient_name ||
            !patientData.gender ||
            !Number.isInteger(patientData.age) ||
            patientData.age < 0 ||
            patientData.age > 120) {
            showMessage("Please enter valid patient information.", "danger");
            return;
        }
        if (patientData.weight_kg !== null &&
            (!Number.isFinite(patientData.weight_kg) ||
                patientData.weight_kg <= 0 || patientData.weight_kg > 1000)) {
            showMessage("Enter a valid visit weight in kilograms.", "danger");
            return;
        }

        submissionInProgress = true;
        saveButton.disabled = true;
        const weightInput = document.getElementById("weightKg");
        weightInput.disabled = Boolean(patientId);
        saveButton.textContent = "Saving...";

        if (cancelEditButton) {
            cancelEditButton.disabled = true;
        }

        try {
            const response = patientId
                ? await apiRequest(`/patients/${patientId}`, "PUT", patientData)
                : await apiRequest("/patients", "POST", patientData);

            if (!patientId) {
                searchInput.value = "";
            }

            updatePatientList(response?.data);
            resetForm();

            const refreshed = await loadPatients();
            const action = patientId ? "updated" : "registered";

            showMessage(
                refreshed
                    ? `Patient ${action} successfully.`
                    : `Patient ${action} successfully, but the list could not be refreshed.`,
                refreshed ? "success" : "warning"
            );
        } catch (error) {
            showMessage(error.message, "danger");
        } finally {
            submissionInProgress = false;
            saveButton.disabled = false;
            document.getElementById("weightKg").disabled = false;
            saveButton.innerHTML = document.getElementById("patientId").value
                ? '<i class="bi bi-pencil-square"></i> Update Patient'
                : '<i class="bi bi-save"></i> Register Patient';

            if (cancelEditButton) {
                cancelEditButton.disabled = false;
            }
        }
    });

    tableBody.addEventListener("click", event => {
        const deleteButton = event.target.closest(".delete-btn");
        if (deleteButton) {
            deletePatient(deleteButton.dataset.id);
            return;
        }

        const editButton = event.target.closest(".edit-btn");
        if (!canEditPatients || !editButton) return;

        const patient = patients.find(
            item => String(item.patient_id) === String(editButton.dataset.id)
        );
        if (!patient) return;

        document.getElementById("patientId").value = patient.patient_id;
        document.getElementById("patient_name").value = patient.patient_name || "";
        document.getElementById("age").value = patient.age ?? "";
        document.getElementById("weightKg").value = "";
        document.getElementById("weightKg").disabled = true;
        document.getElementById("gender").value = patient.gender || "";
        document.getElementById("address").value = patient.address || "";
        document.getElementById("contact").value = patient.contact || "";
        document.getElementById("next_of_kin").value = patient.next_of_kin || "";
        document.getElementById("next_of_kin_relationship").value =
            patient.next_of_kin_relationship || "";
        document.getElementById("next_of_kin_contact").value =
            patient.next_of_kin_contact || "";
        saveButton.innerHTML = '<i class="bi bi-pencil-square"></i> Update Patient';

        if (cancelEditButton) {
            cancelEditButton.style.display = "inline-block";
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    async function deletePatient(patientId) {
        const patient = patients.find(item =>
            String(item.patient_id) === String(patientId)
        );
        if (!patient || !canDeletePatients) return;
        if (!window.confirm(
            `Delete patient ${patient.patient_name} (#${patient.patient_id})? Patients with linked clinical records cannot be deleted.`
        )) return;

        try {
            await apiRequest(`/patients/${patient.patient_id}`, "DELETE");
            patients = patients.filter(item =>
                String(item.patient_id) !== String(patient.patient_id)
            );
            displayPatients();
            showMessage("Patient deleted successfully.", "success");
        } catch (error) {
            showMessage(error.message || "Unable to delete this patient.", "danger");
        }
    }

    visitForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (visitSubmissionInProgress) return;

        const patientId = visitPatientSelect.value;
        const weight = Number(visitWeightInput.value);
        if (!patientId || !Number.isFinite(weight) || weight <= 0 || weight > 1000) {
            visitMessageArea.textContent = "Select a patient and enter a valid visit weight.";
            visitMessageArea.className = "mt-3 text-danger";
            return;
        }

        visitSubmissionInProgress = true;
        checkInButton.disabled = true;
        checkInButton.textContent = "Recording...";
        try {
            await apiRequest(`/patients/${patientId}/visits`, "POST", {
                weight_kg: weight
            });
            await loadPatients();
            visitForm.reset();
            visitMessageArea.textContent = "Patient checked in and visit weight recorded.";
            visitMessageArea.className = "mt-3 text-success";
        } catch (error) {
            visitMessageArea.textContent = error.message || "Unable to record patient check-in.";
            visitMessageArea.className = "mt-3 text-danger";
        } finally {
            visitSubmissionInProgress = false;
            checkInButton.disabled = false;
            checkInButton.textContent = "Record Check-In";
        }
    });

    searchInput.addEventListener("input", displayPatients);
    registrationStartDateInput.addEventListener("change", displayPatients);
    registrationEndDateInput.addEventListener("change", displayPatients);
    clearRegistrationDateFilter.addEventListener("click", () => {
        registrationStartDateInput.value = "";
        registrationEndDateInput.value = "";
        displayPatients();
    });
    cancelEditButton?.addEventListener("click", resetForm);

    loadPatients();
});
