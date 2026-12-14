import { getUserById, getUserByEmail, updateUser } from "./api.js";


const userId = localStorage.getItem("id");


const userNav = document.getElementById("userNav");
const profileForm = document.getElementById("profileForm");
const nameInput = document.getElementById("name");
const documentInput = document.getElementById("document");
const birthDateInput = document.getElementById("birthDate");
const emailInput = document.getElementById("email");
const phoneInput = document.getElementById("phone");


const passwordForm = document.getElementById("passwordForm");
const currentPasswordInput = document.getElementById("currentPassword");
const newPasswordInput = document.getElementById("newPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");


// Cargar los datos del usuario en el formulario
async function loadProfile() {
    try {
        const user = await getUserById(userId);

        userNav.textContent = user.name;
        nameInput.value = user.name;
        documentInput.value = user.document;
        birthDateInput.value = user.birthDate;
        emailInput.value = user.email;
        phoneInput.value = user.phone;
    } catch (error) {
        Swal.fire("Error", "No pudimos cargar tus datos.", "error");
    }
}


// Guardar datos personales
profileForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const name = nameInput.value.trim();
    const birthDate = birthDateInput.value;
    const email = emailInput.value.trim().toLowerCase();
    const phone = phoneInput.value.trim();

    // Campos vacíos
    if (name === "" || birthDate === "" || email === "" || phone === "") {
        Swal.fire("Error", "Completa todos los campos.", "error");
        return;
    }

    // Correo válido
    if (!email.includes("@") || !email.includes(".")) {
        Swal.fire("Error", "Escribe un correo válido.", "error");
        return;
    }

    // Teléfono de 10 números
    if (phone.length !== 10 || isNaN(phone)) {
        Swal.fire("Error", "El teléfono debe tener 10 números.", "error");
        return;
    }

    // Mayor de 18 años
    const today = new Date();
    const birthday18 = new Date(birthDate + "T00:00:00");
    birthday18.setFullYear(birthday18.getFullYear() + 18);

    if (birthday18 > today) {
        Swal.fire("Error", "Debes ser mayor de 18 años.", "error");
        return;
    }

    try {
        // El correo no puede ser de otro usuario
        const users = await getUserByEmail(email);

        for (const user of users) {
            if (user.id != userId) {
                Swal.fire("Error", "Ese correo ya lo usa otro usuario.", "error");
                return;
            }
        }

        // Guardar (el documento no se puede editar)
        await updateUser(userId, {
            name: name,
            birthDate: birthDate,
            email: email,
            phone: phone
        });

        userNav.textContent = name;
        Swal.fire("¡Listo!", "Tus datos se actualizaron.", "success");
    } catch (error) {
        Swal.fire("Error", "No pudimos guardar los cambios.", "error");
    }
});


// Cambiar la contraseña 
passwordForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const currentPassword = currentPasswordInput.value;
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    // Campos vacíos
    if (currentPassword === "" || newPassword === "" || confirmPassword === "") {
        Swal.fire("Error", "Completa los tres campos.", "error");
        return;
    }

    // Mínimo 8 caracteres
    if (newPassword.length < 8) {
        Swal.fire("Error", "La nueva contraseña debe tener mínimo 8 caracteres.", "error");
        return;
    }

    // La confirmación debe ser igual
    if (newPassword !== confirmPassword) {
        Swal.fire("Error", "La nueva contraseña y la confirmación no coinciden.", "error");
        return;
    }

    // No puede ser la misma de antes
    if (newPassword === currentPassword) {
        Swal.fire("Error", "La nueva contraseña debe ser diferente a la actual.", "error");
        return;
    }

    try {
        // Validar la contraseña actual contra JSON Server
        const user = await getUserById(userId);

        if (user.password !== currentPassword) {
            Swal.fire("Error", "La contraseña actual es incorrecta.", "error");
            return;
        }

        // Guardar la nueva contraseña
        await updateUser(userId, { password: newPassword });

        passwordForm.reset();
        Swal.fire("¡Listo!", "Tu contraseña se cambió correctamente.", "success");
    } catch (error) {
        Swal.fire("Error", "No pudimos cambiar la contraseña.", "error");
    }
});


// ojitos
const toggleButtons = document.querySelectorAll(".toggle-password");

for (const button of toggleButtons) {
    button.addEventListener("click", function () {
        const input = document.getElementById(button.dataset.target);
        const icon = button.querySelector("i");

        if (input.type === "password") {
            input.type = "text";
            icon.className = "bi bi-eye-slash";
            button.setAttribute("aria-label", "Ocultar contraseña");
        } else {
            input.type = "password";
            icon.className = "bi bi-eye";
            button.setAttribute("aria-label", "Mostrar contraseña");
        }
    });
}


// Al abrir la página, cargar los datos
loadProfile();