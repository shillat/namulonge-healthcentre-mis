// Login form
const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;
        const loginMessage = document.getElementById("loginMessage");

        const loginButton = loginForm.querySelector("button[type='submit']");

        loginMessage.textContent = "";
        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";

        try {

            const response = await fetch(
                "https://namulonge-healthcentre-mis.onrender.com/api/auth/login",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        username,
                        password
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Login failed.");
            }

            // Store authentication information
            localStorage.setItem("token", result.token);
            localStorage.setItem("user", JSON.stringify(result.user));

            loginMessage.textContent = "Login successful. Redirecting...";
            loginMessage.style.color = "green";

            const role = String(result.user?.role || "").toLowerCase();
            window.location.href = role === "receptionist"
                ? "pages/receptionist.html"
                : "dashboard.html";

        } catch (error) {

            loginMessage.textContent = error.message;
            loginMessage.style.color = "red";

            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }

    });

}


// Show and hide password
const togglePassword = document.getElementById("togglePassword");

if (togglePassword) {

    togglePassword.addEventListener("click", () => {

        const passwordInput = document.getElementById("password");

        if (passwordInput.type === "password") {

            passwordInput.type = "text";
            togglePassword.textContent = "Hide";

        } else {

            passwordInput.type = "password";
            togglePassword.textContent = "Show";
        }

    });

}