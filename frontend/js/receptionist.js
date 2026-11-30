document.addEventListener("DOMContentLoaded", () => {

    const totalPatientsElement = document.getElementById("totalPatients");
    const todayPatientsElement = document.getElementById("todayPatients");
    const recentPatientsElement = document.getElementById("recentPatients");

    function getRegistrationTime(patient) {
        if (!patient.registration_date) {
            return NaN;
        }

        return new Date(patient.registration_date).getTime();
    }

    function isRegisteredToday(patient, today) {
        const registrationTime = getRegistrationTime(patient);
        if (!Number.isFinite(registrationTime)) {
            return false;
        }

        const registrationDate = new Date(registrationTime);
        return registrationDate.getFullYear() === today.getFullYear() &&
            registrationDate.getMonth() === today.getMonth() &&
            registrationDate.getDate() === today.getDate();
    }

    // Load patient records from the backend
    async function loadReceptionistDashboard() {

        try {

            const response = await apiRequest("/patients");
            const patients = Array.isArray(response) ? response : response?.data;

            if (!Array.isArray(patients)) {
                throw new Error("The patient list response was invalid.");
            }

            // Update total registered patients
            totalPatientsElement.textContent = patients.length;
            const today = new Date();
            todayPatientsElement.textContent = patients.filter(patient =>
                isRegisteredToday(patient, today)
            ).length;

            const newestFirst = [...patients].sort((a, b) => {
                const timeDifference =
                    getRegistrationTime(b) - getRegistrationTime(a);
                if (Number.isFinite(timeDifference) && timeDifference !== 0) {
                    return timeDifference;
                }

                if (Number.isFinite(getRegistrationTime(a)) !==
                    Number.isFinite(getRegistrationTime(b))) {
                    return Number.isFinite(getRegistrationTime(b)) ? 1 : -1;
                }

                return Number(b.patient_id) - Number(a.patient_id);
            });

            displayRecentPatients(newestFirst.slice(0, 5));

        } catch (error) {

            console.error("Dashboard error:", error);

            totalPatientsElement.textContent = "Error";
            todayPatientsElement.textContent = "Error";

            recentPatientsElement.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger">
                        Unable to retrieve patient records.
                    </td>
                </tr>
            `;
        }
    }


    // Display recent patient registrations
    function displayRecentPatients(patients) {

        recentPatientsElement.innerHTML = "";

        if (patients.length === 0) {

            recentPatientsElement.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted">
                        No patients have been registered yet.
                    </td>
                </tr>
            `;

            return;
        }

        patients.forEach(patient => {

            const row = document.createElement("tr");

            const values = [
                patient.patient_id,
                patient.patient_name,
                patient.age,
                patient.gender,
                patient.contact || "—",
                Number.isFinite(getRegistrationTime(patient))
                    ? new Date(getRegistrationTime(patient)).toLocaleString()
                    : "—"
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value ?? "—";

                row.appendChild(cell);

            });

            recentPatientsElement.appendChild(row);

        });
    }


    // Load dashboard information
    loadReceptionistDashboard();

});