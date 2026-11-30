document.addEventListener("DOMContentLoaded", () => {
    const requestForm = document.getElementById("labRequestForm");
    const requestCard = document.getElementById("labRequestEntryCard");
    const patientInput = document.getElementById("patientSearch");
    const patientIdInput = document.getElementById("patientId");
    const patientSuggestions = document.getElementById("patientSuggestions");
    const visitSelect = document.getElementById("visitId");
    const staffSelect = document.getElementById("staffId");
    const testName = document.getElementById("testName");
    const tableBody = document.getElementById("labRequestTableBody");
    const searchInput = document.getElementById("searchInput");
    const saveButton = document.getElementById("saveButton");
    const formMessage = document.getElementById("formMessage");
    const currentUser = getCurrentUser();
    const role = String(currentUser?.role || "").toLowerCase();

    if (!requestForm || !requestCard || !patientInput || !patientIdInput ||
        !patientSuggestions || !visitSelect || !staffSelect || !testName || !tableBody ||
        !searchInput || !saveButton || !formMessage) {
        return;
    }

    const canCreateRequests = role === "doctor";
    let patients = [];
    let doctors = [];
    let requests = [];
    let results = [];
    let submissionInProgress = false;
    let selectedPatientInput = "";
    let visitLoadSequence = 0;

    requestCard.hidden = !canCreateRequests;

    function getRecords(response) {
        const records = Array.isArray(response) ? response : response?.data;
        if (!Array.isArray(records)) {
            throw new Error("The API returned an invalid records response.");
        }
        return records;
    }

    function showMessage(message, type) {
        formMessage.textContent = message;
        formMessage.className = `mt-3 text-${type}`;
    }

    function hideSuggestions() {
        patientSuggestions.hidden = true;
        patientInput.setAttribute("aria-expanded", "false");
    }

    async function selectPatient(patient) {
        patientIdInput.value = String(patient.patient_id);
        patientInput.value = `${patient.patient_name} (#${patient.patient_id})`;
        selectedPatientInput = patientInput.value;
        hideSuggestions();
        await loadPatientVisits(patient.patient_id);
    }

    async function loadPatientVisits(patientId) {
        const sequence = ++visitLoadSequence;
        visitSelect.disabled = true;
        visitSelect.replaceChildren(new Option("Loading patient visits...", ""));
        try {
            const visits = getRecords(await apiRequest(`/patients/${patientId}/visits`));
            if (sequence !== visitLoadSequence) return;
            visitSelect.replaceChildren(new Option("No visit linked", ""));
            visits.forEach(visit => {
                const date = visit.visit_date
                    ? new Date(visit.visit_date).toLocaleString()
                    : `Visit #${visit.visit_id}`;
                const weight = visit.weight_kg == null
                    ? "weight not recorded"
                    : `${visit.weight_kg} kg`;
                visitSelect.add(new Option(
                    `${date} - ${weight}`,
                    visit.visit_id
                ));
            });
            visitSelect.disabled = visits.length === 0;
        } catch (error) {
            if (sequence !== visitLoadSequence) return;
            visitSelect.replaceChildren(new Option("Unable to load visits", ""));
            visitSelect.disabled = true;
            showMessage(error.message || "Unable to load patient visits.", "danger");
        }
    }

    function showPatientSuggestions() {
        if (patientIdInput.value && patientInput.value === selectedPatientInput) {
            hideSuggestions();
            return;
        }

        patientIdInput.value = "";
        selectedPatientInput = "";
        visitLoadSequence += 1;
        visitSelect.replaceChildren(new Option("Select a patient first", ""));
        visitSelect.disabled = true;
        const term = patientInput.value.trim().toLocaleLowerCase();
        patientSuggestions.replaceChildren();

        if (!term) {
            hideSuggestions();
            return;
        }

        const idTerm = term.replace(/^#/, "");
        const matches = patients.filter(patient =>
            String(patient.patient_id).toLocaleLowerCase().includes(idTerm) ||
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
        patients = getRecords(await apiRequest("/patients"));
    }

    async function loadDoctors() {
        doctors = getRecords(await apiRequest("/staff?role=doctor"));
        const preferredOrder = [
            "DR. NAGOBI LYNN",
            "DR. SSEBULIME DEUS",
            "DR. MUSAMBI FRANK"
        ];
        doctors = doctors
            .filter(doctor =>
                preferredOrder.includes(String(doctor.staff_name).toUpperCase())
            )
            .sort((first, second) =>
                preferredOrder.indexOf(String(first.staff_name).toUpperCase()) -
                preferredOrder.indexOf(String(second.staff_name).toUpperCase())
            );

        staffSelect.replaceChildren(new Option("Select doctor", ""));
        doctors.forEach(doctor => {
            staffSelect.appendChild(new Option(doctor.staff_name, doctor.staff_id));
        });

        if (doctors.length === 0) {
            throw new Error("No placeholder doctor staff records are available.");
        }
    }

    function displayRequests(records = requests) {
        tableBody.replaceChildren();
        if (records.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 6;
            cell.className = "text-center";
            cell.textContent = "No laboratory requests found.";
            return;
        }

        records.forEach(request => {
            const row = tableBody.insertRow();
            const completed = String(request.status || "").toLowerCase() === "completed" ||
                results.some(result =>
                    String(result.request_id) === String(request.request_id)
                );
            const patient = request.patient_name
                ? `${request.patient_name} (#${request.patient_id})`
                : `Patient #${request.patient_id}`;
            const doctor = request.doctor_name ||
                doctors.find(item => String(item.staff_id) === String(request.staff_id))
                    ?.staff_name ||
                `Doctor #${request.staff_id}`;

            [
                request.request_id,
                patient,
                request.test_name,
                doctor,
                request.request_date || request.test_date
                    ? new Date(request.request_date || request.test_date).toLocaleDateString()
                    : "—",
                completed ? "Completed" : "Pending"
            ].forEach(value => {
                row.insertCell().textContent = value == null ? "—" : String(value);
            });
        });
    }

    async function loadRequests() {
        try {
            requests = getRecords(await apiRequest("/lab-requests"));
            displayRequests();
        } catch (error) {
            console.error("Laboratory request loading error:", error);
            tableBody.replaceChildren();
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 6;
            cell.className = "text-center text-danger";
            cell.textContent = error.message || "Failed to load laboratory requests.";
        }
    }

    async function loadResults() {
        try {
            results = getRecords(await apiRequest("/lab-results"));
            displayRequests();
        } catch (error) {
            console.error("Laboratory result loading error:", error);
            results = [];
            displayRequests();
        }
    }

    requestForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (submissionInProgress) return;

        if (!patientIdInput.value) {
            showMessage("Select a registered patient from the suggestions.", "danger");
            patientInput.focus();
            showPatientSuggestions();
            return;
        }
        if (!staffSelect.value || !testName.value.trim()) {
            showMessage("Select the requesting doctor and enter the laboratory investigation.", "danger");
            return;
        }

        const data = {
            patient_id: patientIdInput.value,
            visit_id: visitSelect.value || null,
            staff_id: staffSelect.value,
            test_name: testName.value.trim()
        };

        submissionInProgress = true;
        saveButton.disabled = true;
        saveButton.textContent = "Submitting...";

        try {
            await apiRequest("/lab-requests", "POST", data);
            showMessage("Laboratory request submitted successfully.", "success");
            requestForm.reset();
            patientIdInput.value = "";
            selectedPatientInput = "";
            visitLoadSequence += 1;
            visitSelect.replaceChildren(new Option("Select a patient first", ""));
            visitSelect.disabled = true;
            hideSuggestions();
            await loadRequests();
        } catch (error) {
            console.error("Laboratory request submission error:", error);
            showMessage(error.message || "Unable to submit the laboratory request.", "danger");
        } finally {
            submissionInProgress = false;
            saveButton.disabled = false;
            saveButton.textContent = "Submit Laboratory Request";
        }
    });

    patientInput.addEventListener("input", showPatientSuggestions);
    patientInput.addEventListener("focus", showPatientSuggestions);
    patientInput.addEventListener("keydown", event => {
        const options = [...patientSuggestions.querySelectorAll("button[role='option']")];
        if (event.key === "ArrowDown" && options.length > 0) {
            event.preventDefault();
            options[0].focus();
        } else if (event.key === "Enter" &&
            !patientSuggestions.hidden && options.length > 0) {
            event.preventDefault();
            selectPatient(options[0].patientRecord);
        } else if (event.key === "Escape") {
            hideSuggestions();
        }
    });
    patientSuggestions.addEventListener("keydown", event => {
        const options = [...patientSuggestions.querySelectorAll("button[role='option']")];
        const index = options.indexOf(document.activeElement);
        if (event.key === "ArrowDown" && options.length > 0) {
            event.preventDefault();
            options[(index + 1) % options.length].focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (index <= 0) patientInput.focus();
            else options[index - 1].focus();
        } else if (event.key === "Escape") {
            hideSuggestions();
            patientInput.focus();
        }
    });

    searchInput.addEventListener("input", () => {
        const term = searchInput.value.trim().toLocaleLowerCase();
        displayRequests(requests.filter(request =>
            [
                request.request_id,
                request.patient_id,
                request.patient_name,
                request.doctor_name,
                request.staff_id,
                request.test_name,
                request.status
            ].some(value =>
                String(value ?? "").toLocaleLowerCase().includes(term)
            )
        ));
    });

    window.addEventListener("laboratory-results-updated", loadResults);

    async function initialize() {
        const tasks = [loadRequests(), loadResults()];
        if (canCreateRequests) {
            tasks.push(loadPatients(), loadDoctors());
        }

        const outcomes = await Promise.allSettled(tasks);
        const failure = outcomes.find(outcome => outcome.status === "rejected");
        if (failure) {
            console.error("Laboratory page initialization error:", failure.reason);
            showMessage(
                failure.reason?.message || "Unable to load the laboratory request form.",
                "danger"
            );
        }
    }

    initialize();
});
