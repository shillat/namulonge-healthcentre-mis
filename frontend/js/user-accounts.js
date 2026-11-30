const accountForm = document.getElementById("accountForm");

const accountId = document.getElementById("accountId");
const staffId = document.getElementById("staffId");
const username = document.getElementById("username");
const password = document.getElementById("password");

const accountTableBody = document.getElementById("accountTableBody");
const searchInput = document.getElementById("searchInput");
const formMessage = document.getElementById("formMessage");

const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formHeading = document.getElementById("formHeading");

let staffMembers = [];
let accounts = [];


// LOAD ACCOUNT DATA
async function loadAccountData() {

    try {

        const [staffData, accountData] = await Promise.all([
            apiRequest("/staff"),
            apiRequest("/user-accounts")
        ]);

        staffMembers = staffData;
        accounts = accountData;

        loadStaffDropdown();
        displayAccounts();

    } catch (error) {

        accountTableBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-danger text-center">
                    Failed to load accounts: ${error.message}
                </td>
            </tr>
        `;
    }
}


// LOAD STAFF DROPDOWN
function loadStaffDropdown() {

    staffId.innerHTML = `
        <option value="">Select staff member</option>
    `;

    staffMembers.forEach(member => {

        const option = document.createElement("option");

        option.value = member.staff_id;
        option.textContent = `${member.staff_name} (${member.role})`;

        staffId.appendChild(option);
    });
}


// DISPLAY ACCOUNTS
function displayAccounts(data = accounts) {

    if (!data || data.length === 0) {

        accountTableBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center">
                    No user accounts found.
                </td>
            </tr>
        `;

        return;
    }

    accountTableBody.innerHTML = data.map(account => {

        const member = staffMembers.find(
            staff =>
                String(staff.staff_id) === String(account.staff_id)
        );

        return `
            <tr>
                <td>${account.user_id}</td>
                <td>${member ? member.staff_name : account.staff_id}</td>
                <td>${account.username}</td>
                <td>
                    <button class="btn btn-sm btn-warning"
                        onclick="editAccount(${account.user_id})">
                        Edit
                    </button>

                    <button class="btn btn-sm btn-danger"
                        onclick="deleteAccount(${account.user_id})">
                        Delete
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}


// CREATE OR UPDATE ACCOUNT
accountForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const data = {
        staff_id: staffId.value,
        username: username.value.trim()
    };

    if (password.value.trim()) {
        data.password = password.value;
    }

    try {

        if (accountId.value) {

            await apiRequest(
                `/user-accounts/${accountId.value}`,
                "PUT",
                data
            );

            showMessage("User account updated successfully.", "success");

        } else {

            if (!password.value.trim()) {
                showMessage("Please enter a password.", "danger");
                return;
            }

            await apiRequest("/user-accounts", "POST", data);

            showMessage("User account created successfully.", "success");
        }

        resetForm();
        await loadAccountData();

    } catch (error) {

        showMessage(error.message, "danger");
    }
});


// EDIT ACCOUNT
function editAccount(id) {

    const account = accounts.find(
        item => String(item.user_id) === String(id)
    );

    if (!account) return;

    accountId.value = account.user_id;
    staffId.value = account.staff_id;
    username.value = account.username;

    password.value = "";

    formHeading.textContent = "Update User Account";
    saveButton.textContent = "Update Account";
    cancelButton.hidden = false;

    window.scrollTo({ top: 0, behavior: "smooth" });
}


// DELETE ACCOUNT
async function deleteAccount(id) {

    if (!confirm("Are you sure you want to delete this user account?")) {
        return;
    }

    try {

        await apiRequest(`/user-accounts/${id}`, "DELETE");

        showMessage("User account deleted successfully.", "success");

        await loadAccountData();

    } catch (error) {

        showMessage(error.message, "danger");
    }
}


// RESET FORM
function resetForm() {

    accountForm.reset();
    accountId.value = "";

    formHeading.textContent = "Create User Account";
    saveButton.textContent = "Create Account";
    cancelButton.hidden = true;
}

cancelButton.addEventListener("click", resetForm);


// SEARCH ACCOUNTS
searchInput.addEventListener("input", function () {

    const term = searchInput.value.toLowerCase();

    const filtered = accounts.filter(account => {

        const member = staffMembers.find(
            staff =>
                String(staff.staff_id) === String(account.staff_id)
        );

        return (
            String(account.user_id).includes(term) ||
            (account.username || "").toLowerCase().includes(term) ||
            (member?.staff_name || "").toLowerCase().includes(term)
        );
    });

    displayAccounts(filtered);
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


// INITIAL LOAD
loadAccountData();