import {
    getUserById,
    getAcountsByUserId,
    updateAccount,
    createTransaction
} from "./api.js";

const userId = localStorage.getItem("id") || 1;

let selectedAccount = null;
let isProcessing = false;

const withdrawAccounts = document.querySelector("#withdrawAccounts");
const withdrawForm = document.querySelector("#withdrawForm");
const withdrawModalElement = document.querySelector("#withdrawModal");

const withdrawModal = withdrawModalElement
    ? bootstrap.Modal.getOrCreateInstance(withdrawModalElement)
    : null;


// Formatear valores en pesos colombianos
const formatCurrency = (amount) => {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    }).format(amount);
};


// Escapar contenido dinámico antes de insertarlo en HTML
const escapeHTML = (value) => {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
};


// Obtener datos iniciales
const initializeWithdrawPage = async () => {
    try {
        const [user, accounts] = await Promise.all([
            getUserById(userId),
            getAcountsByUserId(userId)
        ]);

        const navbarUserName = document.querySelector("#userNav");

        if (navbarUserName) {
            navbarUserName.textContent = user.name;
        }

        // Filtrar cuentas activas antes de renderizarlas
        const activeAccounts = accounts.filter(
            account => account.status === "active"
        );

        renderAccounts(activeAccounts);

    } catch (error) {
        console.error("Error al cargar los datos:", error);

        withdrawAccounts.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger mb-0">
                    No fue posible cargar tus cuentas.
                    Inténtalo nuevamente.
                </div>
            </div>
        `;

        Swal.fire({
            icon: "error",
            title: "Error al cargar la información",
            text: "No fue posible obtener tus cuentas."
        });
    }
};


// Renderizar cuentas
const renderAccounts = (accounts) => {
    if (!withdrawAccounts) return;

    if (!accounts.length) {
        withdrawAccounts.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info mb-0">
                    No tienes cuentas activas disponibles para realizar retiros.
                </div>
            </div>
        `;
        return;
    }

    const accountTypes = {
        savings: "Cuenta de ahorros",
        checking: "Cuenta corriente"
    };

    withdrawAccounts.innerHTML = accounts.map(account => {
        const accountType = accountTypes[account.type] || "Cuenta bancaria";

        return `
            <div class="col-md-6">
                <div class="card h-100">
                    <div class="card-body">

                        <div class="d-flex justify-content-between align-items-start mb-3">

                            <div class="rounded-circle p-3 bg-success-subtle text-success">
                                <i class="bi bi-wallet2 fs-4"></i>
                            </div>

                            <span class="badge text-bg-success">
                                Activa
                            </span>

                        </div>

                        <h6 class="text-secondary mb-1">
                            ${escapeHTML(accountType)}
                        </h6>

                        <p class="fw-semibold mb-3">
                            **** ${escapeHTML(String(account.number).slice(-4))}
                        </p>

                        <p class="text-secondary small mb-1">
                            Saldo disponible
                        </p>

                        <h5 class="fw-bold mb-4">
                            ${formatCurrency(account.balance)}
                        </h5>

                        <button
                            type="button"
                            class="btn btn-primary w-100"
                            data-account-id="${escapeHTML(account.id)}"
                        >
                            <i class="bi bi-cash-stack me-2"></i>
                            Retirar
                        </button>

                    </div>
                </div>
            </div>
        `;
    }).join("");
};


// Seleccionar cuenta
withdrawAccounts?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-account-id]");

    if (!button) return;

    try {
        const account = await getAccountById(button.dataset.accountId);

        if (!account || account.status !== "active") {
            await Swal.fire({
                icon: "error",
                title: "Cuenta no disponible",
                text: "La cuenta seleccionada no está disponible para retiros."
            });

            return;
        }

        selectedAccount = account;

        const accountTypes = {
            savings: "Cuenta de ahorros",
            checking: "Cuenta corriente"
        };

        const accountType = accountTypes[account.type] || "Cuenta bancaria";

        document.querySelector("#selectedAccount").textContent =
            `${accountType} - **** ${String(account.number).slice(-4)}`;

        document.querySelector("#withdrawAccountId").value = account.id;

        document.querySelector("#availableBalance").textContent =
            formatCurrency(account.balance);

        withdrawForm.reset();

        // Restaurar los datos de la cuenta después de limpiar el formulario
        document.querySelector("#withdrawAccountId").value = account.id;

        document.querySelector("#selectedAccount").textContent =
            `${accountType} - **** ${String(account.number).slice(-4)}`;

        document.querySelector("#availableBalance").textContent =
            formatCurrency(account.balance);

        withdrawModal?.show();

    } catch (error) {
        console.error("Error al seleccionar la cuenta:", error);

        Swal.fire({
            icon: "error",
            title: "Error",
            text: "No fue posible consultar la cuenta seleccionada."
        });
    }
});


// Procesar formulario
withdrawForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isProcessing) return;

    if (!selectedAccount) {
        Swal.fire({
            icon: "warning",
            title: "Selecciona una cuenta",
            text: "Debes seleccionar una cuenta antes de continuar."
        });

        return;
    }

    const amountInput = document.querySelector("#withdrawAmount");
    const descriptionInput = document.querySelector("#withdrawDescription");

    const amountValue = amountInput.value.trim();
    const amount = Number(amountValue);
    const description = descriptionInput.value.trim();

    // Validar que el monto sea numérico y mayor que cero
    if (
        amountValue === "" ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isSafeInteger(amount)
    ) {
        Swal.fire({
            icon: "warning",
            title: "Monto inválido",
            text: "Ingresa un monto entero mayor que cero."
        });

        amountInput.focus();
        return;
    }

    // Validar saldo disponible
    if (amount > Number(selectedAccount.balance)) {
        Swal.fire({
            icon: "warning",
            title: "Saldo insuficiente",
            html: `
                <p class="mb-2">
                    El monto que deseas retirar supera tu saldo disponible.
                </p>

                <p class="mb-1">
                    <strong>Saldo disponible:</strong>
                    ${formatCurrency(selectedAccount.balance)}
                </p>

                <p class="mb-0">
                    <strong>Monto solicitado:</strong>
                    ${formatCurrency(amount)}
                </p>
            `
        });

        amountInput.focus();
        return;
    }

    // Mostrar resumen y solicitar confirmación
    const confirmation = await Swal.fire({
        icon: "question",
        title: "Confirmar retiro",

        html: `
            <div class="text-start">

                <p class="mb-2">
                    <strong>Cuenta:</strong><br>
                    ${escapeHTML(selectedAccount.number)}
                </p>

                <p class="mb-2">
                    <strong>Monto a retirar:</strong><br>
                    <span class="fs-4 text-danger fw-bold">
                        ${formatCurrency(amount)}
                    </span>
                </p>

                <p class="mb-2">
                    <strong>Descripción:</strong><br>
                    ${escapeHTML(description || "Retiro")}
                </p>

                <hr>

                <p class="mb-0">
                    <strong>Saldo después del retiro:</strong><br>
                    ${formatCurrency(Number(selectedAccount.balance) - amount)}
                </p>

            </div>
        `,

        showCancelButton: true,
        confirmButtonText: "Confirmar retiro",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#00432f",
        reverseButtons: true
    });

    if (!confirmation.isConfirmed) return;

    await executeWithdrawal(amount, description);
});


// Ejecutar retiro
const executeWithdrawal = async (amount, description) => {
    const submitButton = withdrawForm.querySelector('[type="submit"]');

    if (isProcessing) return;

    isProcessing = true;

    try {
        submitButton.disabled = true;

        Swal.fire({
            title: "Procesando retiro",
            text: "Por favor, espera...",
            allowOutsideClick: false,
            allowEscapeKey: false,
            didOpen: () => Swal.showLoading()
        });

        // Consultar nuevamente la cuenta para obtener el saldo actual
        const account = await getAccountById(selectedAccount.id);

        if (!account || account.status !== "active") {
            throw new Error("La cuenta ya no está disponible.");
        }

        const currentBalance = Number(account.balance);

        // Volver a validar el saldo antes de actualizar
        if (amount > currentBalance) {
            throw new Error(
                "El saldo disponible ha cambiado. No tienes fondos suficientes para realizar este retiro."
            );
        }

        const newBalance = currentBalance - amount;

        if (!Number.isSafeInteger(newBalance) || newBalance < 0) {
            throw new Error("El saldo resultante no es válido.");
        }

        // Actualizar saldo de la cuenta
        await updateAccount(account.id, {
            balance: newBalance
        });

        // Registrar transacción
        try {
            await createTransaction({
                accountId: Number(account.id),
                type: "withdrawal",
                amount,
                description: description || "Retiro",
                targetAccount: null,
                balanceAfter: newBalance,
                date: new Date().toISOString()
            });

        } catch (transactionError) {

            // Intentar restaurar el saldo si falla el registro
            try {
                await updateAccount(account.id, {
                    balance: currentBalance
                });

            } catch (rollbackError) {
                console.error(
                    "No fue posible restaurar el saldo:",
                    rollbackError
                );
            }

            throw transactionError;
        }

        selectedAccount.balance = newBalance;

        withdrawModal?.hide();
        withdrawForm.reset();

        // Mostrar comprobante
        await Swal.fire({
            icon: "success",
            title: "¡Retiro realizado!",

            html: `
                <div class="text-start">

                    <div class="text-center mb-3">

                        <i class="bi bi-check-circle-fill text-success display-4"></i>

                        <h4 class="text-danger fw-bold mt-2">
                            - ${formatCurrency(amount)}
                        </h4>

                        <p class="text-secondary mb-0">
                            Retiro exitoso
                        </p>

                    </div>

                    <hr>

                    <p class="mb-2">
                        <strong>Cuenta:</strong><br>
                        ${escapeHTML(account.number)}
                    </p>

                    <p class="mb-2">
                        <strong>Descripción:</strong><br>
                        ${escapeHTML(description || "Retiro")}
                    </p>

                    <p class="mb-2">
                        <strong>Fecha:</strong><br>
                        ${new Intl.DateTimeFormat("es-CO", {
                dateStyle: "long",
                timeStyle: "short"
            }).format(new Date())}
                    </p>

                    <p class="mb-2">
                        <strong>Saldo anterior:</strong><br>
                        ${formatCurrency(currentBalance)}
                    </p>

                    <p class="mb-0">
                        <strong>Nuevo saldo:</strong><br>
                        ${formatCurrency(newBalance)}
                    </p>

                </div>
            `,

            confirmButtonText: "Finalizar",
            confirmButtonColor: "#00432f"
        });

        // Actualizar las cuentas mostradas
        await initializeWithdrawPage();

    } catch (error) {
        console.error("Error al realizar el retiro:", error);

        Swal.fire({
            icon: "error",
            title: "No se pudo completar el retiro",
            text: error.message ||
                "Ocurrió un error al procesar la operación."
        });

    } finally {
        isProcessing = false;
        submitButton.disabled = false;
    }
};


// Consultar cuenta por ID
const getAccountById = async (id) => {
    const accounts = await getAcountsByUserId(userId);

    return accounts.find(
        account => String(account.id) === String(id)
    );
};


// Inicializar página
initializeWithdrawPage();