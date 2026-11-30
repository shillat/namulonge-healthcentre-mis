document.addEventListener("DOMContentLoaded", function () {

    const staffForm = document.getElementById("staffForm");
    const staffId = document.getElementById("staffId");
    const staffName = document.getElementById("staffName");
    const staffRole = document.getElementById("staffRole");

    const staffTableBody = document.getElementById("staffTableBody");
    const searchInput = document.getElementById("searchInput");

    const saveButton = document.getElementById("saveButton");
    const cancelButton = document.getElementById("cancelButton");

    const formHeading = document.getElementById("formHeading");
    const formMessage = document.getElementById("formMessage");
    const staffMessage = document.getElementById("staffMessage");

    let staffRecords = [];

    // 1. Fetch all staff members
    async function loadStaff() {
        try {
            const response = await apiRequest("/staff");

            staffRecords = response;
            displayStaff(staffRecords);

        } catch (error) {
            console.error(error);

            staffTableBody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-danger text-center">
                        Failed to load staff records.
                    </td>
                </tr>
            `;
        }
    }

    // 2. Display staff members
    function displayStaff(records) {

        staffTableBody.innerHTML = "";

        if (records.length === 0) {
            staffTableBody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center">
                        No staff members found.
                    </td>
                </tr>
            `;
            return;
        }

        records.forEach(function (staff) {

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${staff.staff_id}</td>
                <td></td>
                <td></td>
                <td></td>
            `;

            row.children[1].textContent = staff.staff_name;
            row.children[2].textContent = staff.role;

            const editButton = document.createElement("button");
            editButton.textContent = "Edit";
            editButton.className = "btn btn-sm btn-primary me-2";

            editButton.addEventListener("click", function () {
                editStaff(staff);
            });

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "btn btn-sm btn-danger";

            deleteButton.addEventListener("click", function () {
                deleteStaff(staff.staff_id);
            });

            row.children[3].appendChild(editButton);
            row.children[3].appendChild(deleteButton);

            staffTableBody.appendChild(row);
        });
    }

    // 3. Register or update staff
    staffForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const id = staffId.value;

        const staffData = {
            staff_name: staffName.value.trim(),
            role: staffRole.value
        };

        if (!staffData.staff_name || !staffData.role) {
            showMessage("Please fill in all fields.", "danger");
            return;
        }

        try {

            saveButton.disabled = true;

            if (id) {

                await apiRequest(`/staff/${id}`, "PUT", staffData);

                showMessage("Staff details updated successfully.", "success");

            } else {

                await apiRequest("/staff", "POST", staffData);

                showMessage("Staff member registered successfully.", "success");
            }

            resetForm();
            await loadStaff();

        } catch (error) {

            console.error(error);
            showMessage(error.message, "danger");

        } finally {
            saveButton.disabled = false;
        }
    });

    // 4. Edit staff
    function editStaff(staff) {

        staffId.value = staff.staff_id;
        staffName.value = staff.staff_name;
        staffRole.value = staff.role;

        formHeading.textContent = "Update Staff Details";
        saveButton.textContent = "Update Staff";

        cancelButton.style.display = "inline-block";

        window.scrollTo(0, 0);
    }

    // 5. Delete staff
    async function deleteStaff(id) {

        if (!confirm("Are you sure you want to delete this staff member?")) {
            return;
        }

        try {

            await apiRequest(`/staff/${id}`, "DELETE");

            staffMessage.textContent = "Staff member deleted successfully.";
            staffMessage.className = "text-success";

            await loadStaff();

        } catch (error) {

            console.error(error);

            staffMessage.textContent = error.message;
            staffMessage.className = "text-danger";
        }
    }

    // 6. Search staff
    searchInput.addEventListener("input", function () {

        const searchTerm = searchInput.value.toLowerCase().trim();

        const filteredRecords = staffRecords.filter(function (staff) {

            return (
                String(staff.staff_id).includes(searchTerm) ||
                staff.staff_name.toLowerCase().includes(searchTerm) ||
                staff.role.toLowerCase().includes(searchTerm)
            );
        });

        displayStaff(filteredRecords);
    });

    // 7. Cancel editing
    cancelButton.addEventListener("click", resetForm);

    function resetForm() {

        staffForm.reset();
        staffId.value = "";

        formHeading.textContent = "Register New Staff Member";
        saveButton.textContent = "Register Staff";

        cancelButton.style.display = "none";
    }

    // 8. Display messages
    function showMessage(message, type) {

        formMessage.textContent = message;
        formMessage.className = `mt-3 text-${type}`;
    }

    // Load records when page opens
    loadStaff();

});