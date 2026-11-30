const API_BASE_URL = "https://namulonge-healthcentre-mis.onrender.com/api";

// Get stored authentication token
function getToken() {
    return localStorage.getItem("token");
}


// Get logged-in user
function getCurrentUser() {

    const user = localStorage.getItem("user");

    return user ? JSON.parse(user) : null;
}

const roleNavigation = {
    administrator: [
        ["Dashboard", "dashboard.html", "bi-grid"],
        ["Staff Management", "pages/staff.html", "bi-person-badge"],
        ["User Accounts", "pages/user-accounts.html", "bi-person-lock"],
        ["Operational Reports", "pages/reports.html", "bi-clipboard-data"],
        ["Performance Reports", "pages/performance-reports.html", "bi-graph-up"],
        ["Security & Activity Log", "pages/audit-logs.html", "bi-shield-lock"]
    ],
    receptionist: [
        ["Dashboard", "pages/receptionist.html", "bi-grid"],
        ["Register Patient", "pages/patients.html#patientForm", "bi-person-plus"],
        ["Patient Records", "pages/patients.html#patientsTableBody", "bi-people"]
    ],
    doctor: [
        ["Dashboard", "dashboard.html", "bi-grid"],
        ["Patient Records", "pages/patients.html#patientsTableBody", "bi-people"],
        ["Consultations", "pages/consultations.html", "bi-clipboard2-pulse"],
        ["Laboratory Requests", "pages/lab-requests.html", "bi-eyedropper"],
        ["Laboratory Results", "pages/lab-results.html", "bi-clipboard2-check"],
        ["Prescriptions", "pages/prescriptions.html", "bi-prescription2"]
    ],
    laboratory: [
        ["Dashboard", "dashboard.html", "bi-grid"],
        ["Laboratory Requests", "pages/lab-requests.html", "bi-eyedropper"],
        ["Laboratory Results", "pages/lab-results.html", "bi-clipboard2-check"]
    ],
    pharmacist: [
        ["Dashboard", "dashboard.html", "bi-grid"],
        ["Prescriptions", "pages/prescriptions.html", "bi-prescription2"],
        ["Medicines", "pages/medicines.html", "bi-capsule"],
        ["Dispensing", "pages/dispensing.html", "bi-bag-check"]
    ]
};

function addLogoutNavigationStyles() {
    if (document.getElementById("logout-navigation-styles")) return;

    const style = document.createElement("style");
    style.id = "logout-navigation-styles";
    style.textContent = `
        .sidebar a.logout-link:hover,
        .sidebar a.logout-link:active,
        .sidebar a.logout-link.active,
        .sidebar a.logout-link:focus-visible,
        .menu-link.logout-link:hover,
        .menu-link.logout-link:active,
        .menu-link.logout-link.active,
        .menu-link.logout-link:focus-visible {
            background-color: #9b3434 !important;
            color: #ffffff !important;
        }
    `;
    document.head.appendChild(style);
}

const pageRoleAccess = {
    "patients.html": ["administrator", "receptionist", "doctor", "laboratory", "pharmacist"],
    "staff.html": ["administrator"],
    "user-accounts.html": ["administrator"],
    "consultations.html": ["administrator", "doctor"],
    "lab-requests.html": ["administrator", "doctor", "laboratory"],
    "lab-results.html": ["administrator", "doctor", "laboratory"],
    "medicines.html": ["administrator", "pharmacist"],
    "prescriptions.html": ["administrator", "doctor", "pharmacist"],
    "dispensing.html": ["administrator", "pharmacist"],
    "reports.html": ["administrator"],
    "performance-reports.html": ["administrator"],
    "audit-logs.html": ["administrator"]
};

const operationalRecordPages = new Set([
    "patients.html",
    "consultations.html",
    "lab-requests.html",
    "lab-results.html",
    "medicines.html",
    "prescriptions.html",
    "dispensing.html"
]);

function addOperationalReportsBackLink(pageName) {
    if (!operationalRecordPages.has(pageName)) return;

    const main = document.querySelector("main.main-content");
    if (!main) return;

    const link = document.createElement("a");
    link.className = "admin-reports-back-link";
    link.href = "reports.html";
    link.setAttribute("aria-label", "Back to Operational Reports");
    link.textContent = "← Back to Operational Reports";

    const style = document.createElement("style");
    style.textContent = `
        .admin-reports-back-link {
            display: inline-block;
            margin-bottom: 20px;
            color: #174d7a;
            font-weight: 600;
            text-decoration: none;
        }
        .admin-reports-back-link:hover {
            color: #103858;
            text-decoration: underline;
        }
    `;
    document.head.appendChild(style);
    main.prepend(link);

    if (pageName === "patients.html") {
        document.querySelector(".page-header .back-link")?.setAttribute("hidden", "");
    }
}

function getDashboardUrl(role) {
    const inPagesDirectory = window.location.pathname.includes("/pages/");
    if (role === "receptionist") {
        return inPagesDirectory ? "receptionist.html" : "pages/receptionist.html";
    }
    return inPagesDirectory ? "../dashboard.html" : "dashboard.html";
}

function getCurrentPageName() {
    return window.location.pathname.split("/").pop().toLowerCase();
}

function appendRoleNavigationLink(container, item, currentPage, basePath, dashboard) {
    const [label, target, icon] = item;
    const link = document.createElement("a");
    link.href = `${basePath}${target}`;
    link.className = dashboard ? "menu-link" : "";
    const targetPage = target.split("#")[0].split("/").pop().toLowerCase();
    if (targetPage === currentPage) {
        link.classList.add("active");
    }

    if (dashboard) {
        const iconElement = document.createElement("i");
        iconElement.className = `bi ${icon}`;
        const text = document.createElement("span");
        text.textContent = label;
        link.append(iconElement, text);
    } else {
        link.textContent = label;
    }
    container.appendChild(link);
}

function renderRoleNavigation(role) {
    const navigation = roleNavigation[role];
    if (!navigation) return;

    const currentPage = getCurrentPageName();
    const isDashboardPage = currentPage === "dashboard.html";
    const basePath = window.location.pathname.includes("/pages/") ? "../" : "";
    const dashboardMenu = document.querySelector(".sidebar-menu");

    if (dashboardMenu) {
        dashboardMenu.replaceChildren();
        const heading = document.createElement("p");
        heading.className = "menu-heading";
        heading.textContent = "MENU";
        dashboardMenu.appendChild(heading);
        navigation.forEach(item =>
            appendRoleNavigationLink(dashboardMenu, item, currentPage, basePath, true)
        );
        return;
    }

    const sidebar = document.querySelector("aside.sidebar");
    if (sidebar) {
        const logoutLink = sidebar.querySelector('a[href*="index.html"]');
        sidebar.querySelectorAll("a").forEach(link => link.remove());
        navigation.forEach(item =>
            appendRoleNavigationLink(sidebar, item, currentPage, basePath, false)
        );
        if (logoutLink) {
            logoutLink.classList.add("logout-link");
            logoutLink.classList.add("mt-4");
            sidebar.appendChild(logoutLink);
        }
        return;
    }

    if (currentPage === "patients.html") {
        const header = document.querySelector(".page-header");
        if (!header) return;

        const nav = document.createElement("nav");
        nav.className = "role-navigation";
        nav.setAttribute("aria-label", "Main navigation");
        const style = document.createElement("style");
        style.textContent = `
            .role-navigation {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin-top: 18px;
            }
            .role-navigation a {
                padding: 8px 12px;
                border-radius: 6px;
                background: #f1f5f9;
                color: #174d7a;
                font-weight: 600;
                text-decoration: none;
            }
            .role-navigation a:hover,
            .role-navigation a.active {
                background: #174d7a;
                color: white;
            }
        `;
        document.head.appendChild(style);
        navigation.forEach(item =>
            appendRoleNavigationLink(nav, item, currentPage, basePath, false)
        );
        header.appendChild(nav);
    }
}

function applyRolePermissions() {
    const role = String(getCurrentUser()?.role || "").toLowerCase();

    if (!getToken() || !roleNavigation[role]) {
        window.location.replace(getLoginPageUrl());
        return;
    }

    const pageName = getCurrentPageName();
    const isReceptionDashboard = pageName === "receptionist.html";
    const allowedRoles = pageRoleAccess[pageName];

    if (pageName === "dashboard.html" && role === "receptionist") {
        window.location.replace(getDashboardUrl(role));
        return;
    }
    if (isReceptionDashboard && role !== "receptionist" && role !== "administrator") {
        window.location.replace(getDashboardUrl(role));
        return;
    }
    if (allowedRoles && !allowedRoles.includes(role)) {
        window.location.replace(getDashboardUrl(role));
        return;
    }

    renderRoleNavigation(role);
    if (role === "administrator") {
        addOperationalReportsBackLink(pageName);
    }
}

addLogoutNavigationStyles();
applyRolePermissions();
document.addEventListener("click", event => {
    const logoutLink = event.target.closest(
        "a.logout-link, #logoutBtn, a[onclick*='logout']"
    );
    if (!logoutLink) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    logout(logoutLink.href);
}, true);


// Check authentication
function checkAuthentication() {

    if (!getToken()) {
        window.location.href = getLoginPageUrl();
    }
}


// Logout
async function logout(destination = getLoginPageUrl()) {
    const token = getToken();
    if (token) {
        try {
            const response = await fetch(`${API_BASE_URL}/auth/logout`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!response.ok) {
                console.error("Logout recording failed:", response.status);
            }
        } catch (error) {
            console.error("Logout recording failed:", error.message);
        }
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = destination || getLoginPageUrl();
}

function getLoginPageUrl() {
    return window.location.pathname.includes("/pages/")
        ? "../index.html"
        : "index.html";
}


// API request function
async function apiRequest(endpoint, method = "GET", data = null) {

    const options = {

        method: method,

        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${getToken()}`
        }

    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        options
    );

    const result = await response.json();

    // Handle expired or invalid sessions
    if (response.status === 401) {

        logout();

        throw new Error("Your session has expired. Please log in again.");

    }

    if (!response.ok) {

        throw new Error(result.message || "Something went wrong.");

    }

    return result;

}