document.addEventListener("DOMContentLoaded", () => {
    const integratedForm = document.getElementById("integratedLabResultForm");
    const form = integratedForm || document.getElementById("labResultForm");
    const requestSelect = document.getElementById(
        integratedForm ? "integratedLabResultRequestId" : "labRequestId"
    );
    const resultValue = document.getElementById(
        integratedForm ? "integratedLabResultValue" : "resultValue"
    );
    const tableBody = document.getElementById(
        integratedForm ? "integratedLabResultTableBody" : "labResultTableBody"
    );
    const searchInput = document.getElementById(
        integratedForm ? "integratedLabResultSearchInput" : "searchInput"
    );
    const saveButton = document.getElementById(
        integratedForm ? "integratedLabResultSaveButton" : "saveButton"
    );
    const formMessage = document.getElementById(
        integratedForm ? "integratedLabResultMessage" : "formMessage"
    );
    const currentUser = getCurrentUser();
    const role = String(currentUser?.role || "").toLowerCase();
    const canRecordResults = role === "laboratory";

    if (!form || !requestSelect || !resultValue || !tableBody ||
        !searchInput || !saveButton || !formMessage) {
        return;
    }

    const formCard = form.closest(".content-card");
    if (formCard) formCard.hidden = !canRecordResults;

    let requests = [];
    let results = [];
    let submissionInProgress = false;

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

    async function loadRequests() {
        requests = getRecords(await apiRequest("/lab-requests"));
        requestSelect.replaceChildren(new Option("Select laboratory request", ""));

        requests.forEach(request => {
            const option = document.createElement("option");
            option.value = request.request_id;
            const patient = request
                ? ` - ${request.patient_name || `Patient #${request.patient_id}`}`
                : "";
            option.textContent =
                `Request #${request.request_id}${patient} - ${request.test_name}`;
            requestSelect.appendChild(option);
        });
    }

    function displayResults(records = results) {
        tableBody.replaceChildren();

        if (records.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 5;
            cell.className = "text-center";
            cell.textContent = "No laboratory results found.";
            return;
        }

        records.forEach(result => {
            const request = requests.find(item =>
                String(item.request_id) === String(result.request_id)
            );
            const row = tableBody.insertRow();

            [
                result.result_id,
                result.request_id,
                request?.patient_name
                    ? `${request.patient_name} (#${request.patient_id})`
                    : request
                        ? `Patient #${request.patient_id}`
                        : "Patient unavailable",
                result.result,
                result.result_date
                    ? new Date(result.result_date).toLocaleDateString()
                    : "—"
            ].forEach(value => {
                row.insertCell().textContent = value ?? "—";
            });
        });
    }

    async function loadResults() {
        results = getRecords(await apiRequest("/lab-results"));
        displayResults();
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (submissionInProgress) return;

        if (!currentUser?.staff_id) {
            showMessage("Your account is not linked to a staff record.", "danger");
            return;
        }

        const data = {
            request_id: requestSelect.value,
            staff_id: currentUser.staff_id,
            result: resultValue.value.trim(),
            result_date: new Date().toISOString()
        };

        if (!data.request_id || !data.result) {
            showMessage("Select a laboratory request and enter its result.", "danger");
            return;
        }

        submissionInProgress = true;
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        try {
            await apiRequest("/lab-results", "POST", data);
            showMessage("Laboratory result saved successfully.", "success");
            form.reset();
            await loadResults();

            window.dispatchEvent(new CustomEvent("laboratory-results-updated"));
        } catch (error) {
            console.error("Laboratory result save error:", error);
            showMessage(error.message || "Unable to save laboratory result.", "danger");
        } finally {
            submissionInProgress = false;
            saveButton.disabled = false;
            saveButton.textContent = "Save Result";
        }
    });

    searchInput.addEventListener("input", () => {
        const term = searchInput.value.trim().toLocaleLowerCase();
        displayResults(results.filter(result => {
            const request = requests.find(item =>
                String(item.request_id) === String(result.request_id)
            );

            return [
                result.result_id,
                result.request_id,
                result.result,
                request?.patient_name,
                request?.patient_id,
                request?.test_name
            ].some(value =>
                String(value ?? "").toLocaleLowerCase().includes(term)
            );
        }));
    });

    async function initialize() {
        try {
            await loadRequests();
        } catch (error) {
            console.error("Laboratory request loading error:", error);
            showMessage(error.message, "danger");
        }

        try {
            await loadResults();
        } catch (error) {
            console.error("Laboratory result loading error:", error);
            tableBody.replaceChildren();
            const row = tableBody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 5;
            cell.className = "text-center text-danger";
            cell.textContent = "Failed to load laboratory results.";
        }
    }

    initialize();
});
