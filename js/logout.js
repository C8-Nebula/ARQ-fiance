// Cierra la sesión con confirmación (SweetAlert2)
const btnLogout = document.getElementById("btnLogout");

if (btnLogout) {
    btnLogout.addEventListener("click", async (event) => {
        event.preventDefault();

        // El verde del tema, leído desde el CSS (no queda quemado aquí)
        const green = getComputedStyle(document.documentElement)
            .getPropertyValue("--arq-green").trim();

        const result = await Swal.fire({
            title: "¿Cerrar sesión?",
            text: "Tendrás que volver a ingresar tu correo y contraseña.",
            icon: "question",
            showCancelButton: true,
            confirmButtonText: "Sí, cerrar sesión",
            cancelButtonText: "Cancelar",
            confirmButtonColor: green,
            reverseButtons: true
        });

        if (result.isConfirmed) {
            localStorage.removeItem("id");
            sessionStorage.removeItem("username");
            window.location.replace("login.html");
        }
    });
}