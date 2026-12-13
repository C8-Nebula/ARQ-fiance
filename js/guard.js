//manda al login si no hay sesion
const checkSession = () => {
    if (!localStorage.getItem("id")) {
        window.location.replace("login.html");
    }
};

checkSession();

// aplica con flecha atras
window.addEventListener("pageshow", checkSession);