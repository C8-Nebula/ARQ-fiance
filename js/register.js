import { createUser } from "./api.js";

// Se compara la fecha por sus componentes para evitar desfases de zona horaria.
export function calculateAge(birthDate, today = new Date()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
        throw new Error("Ingresa una fecha de nacimiento válida.");
    }

    const [year, month, day] = birthDate.split("-").map(Number);
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);
    const currentDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    if (year < 1 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
        throw new Error("Ingresa una fecha de nacimiento válida.");
    }
    if (date > currentDate) {
        throw new Error("La fecha de nacimiento no puede ser futura.");
    }

    let age = today.getFullYear() - year;
    if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) {
        age--;
    }
    return age;
}

const form = document.getElementById("registerForm");
const birthDateInput = document.getElementById("birthDate");
const submitButton = document.getElementById("registerButton");
const today = new Date();
birthDateInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

function showMessage(options) {
    return Swal.fire({
        confirmButtonText: "Aceptar",
        allowOutsideClick: false,
        allowEscapeKey: false,
        confirmButtonColor: getComputedStyle(document.documentElement).getPropertyValue("--arq-green").trim() || "#00432f",
        ...options,
    });
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled || !form.reportValidity()) return;

    const data = new FormData(form);
    const user = {
        name: data.get("name").trim(),
        document: data.get("document").trim(),
        birthDate: data.get("birthDate"),
        email: data.get("email").trim().toLowerCase(),
        phone: data.get("phone").trim(),
        password: data.get("password"),
    };

    submitButton.disabled = true;
    submitButton.textContent = "Registrando…";

    try {
        if (Object.values(user).some(value => !value.trim())) {
            throw new Error("Completa todos los campos.");
        }

        if (calculateAge(user.birthDate) < 18) {
            await showMessage({
                icon: "warning",
                title: "Registro para mayores de edad",
                text: "Debes tener al menos 18 años para registrarte. Acércate a la oficina más cercana para recibir asesoría.",
            });
            return;
        }

        await createUser({ ...user, role: "client", createdAt: new Date().toISOString() });
        form.reset();
        await showMessage({ icon: "success", title: "Registro exitoso", text: "Tu usuario se creó correctamente." });
    } catch (error) {
        const connectionError = error instanceof TypeError || error.name === "TimeoutError";
        await showMessage({
            icon: "error",
            title: "No se pudo registrar",
            text: connectionError ? "No se pudo conectar con el servidor. Intenta nuevamente." : error.message,
        });
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Crear usuario";
    }
});
