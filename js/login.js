import { getUserByEmail } from "./api.js";

// Elementos del HTML
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

// Si ya hay sesión, no mostrar el login
if (localStorage.getItem("id")) {
    window.location.replace("dashboard.html");
}

// Ojito
togglePassword.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";

    const icon = togglePassword.querySelector("i");
    icon.className = isHidden ? "bi bi-eye-slash" : "bi bi-eye";
    togglePassword.setAttribute("aria-label", isHidden ? "Ocultar contraseña" : "Mostrar contraseña");
});

// Mostrar error con SweetAlert2
const showError = (message) => {
    const green = getComputedStyle(document.documentElement)
        .getPropertyValue("--arq-green").trim();

    Swal.fire({
        icon: "error",
        title: "No pudimos iniciar sesión",
        text: message,
        confirmButtonText: "Intentar de nuevo",
        confirmButtonColor: green
    });
};

// Enviar el formulario
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    // Campos vacíos
    if (!email || !password) {
        showError("Escribe tu correo y tu contraseña.");
        return;
    }

    try {
        // Buscar el usuario en JSON Server
        const users = await getUserByEmail(email);
        const user = users[0];

        // Validar correo y contraseña
        if (!user || user.password !== password) {
            showError("Correo o contraseña incorrectos.");
            return;
        }

        // Guardar la sesión
        localStorage.setItem("id", user.id);

        window.location.replace("dashboard.html");

    } catch (error) {
        showError("No pudimos conectarnos con el servidor. Intenta de nuevo.");
    }
});