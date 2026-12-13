import {
    getUserById,
    getAcountsByUserId,
    updateAccount,
    createTransaction
} from "./api.js";

const userId = localStorage.getItem("id") || 1;

let selectedAccount = null;

const depositAccounts = document.querySelector("#depositAccounts");
const depositForm = document.querySelector("#depositForm");
const depositModalElement = document.querySelector("#depositModal");

const depositModal = depositModalElement
    ? bootstrap.Modal.getOrCreateInstance(depositModalElement)
    : null;

// Formatear valores en pesos colombianos
const formatCurrency = (amount) => {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    }).format(amount);
};

// Escapar texto recibido desde la API antes de insertarlo en HTML
const escapeHTML = (value) => {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
};

// Obtener y mostrar los datos iniciales
const initializeDepositPage = async () => {
    try {
        const [user, accounts] = await Promise.all([
            getUserById(userId),
            getAcountsByUserId(userId)
        ]);

        // Actualizar nombre del usuario
        const navbarUserName = document.querySelector("#userNav");

        if (navbarUserName) {
            navbarUserName.textContent = user.name;
        }

        // Filtrar cuentas activas fuera del renderizador
        const activeAccounts = accounts.filter(
            account => account.status === "active"
        );

        renderAccounts(activeAccounts);

    } catch (error) {
        console.error("Error al cargar los datos:", error);

        Swal.fire({
            icon: "error",
            title: "Error al cargar la información",
            text: "No fue posible obtener tus cuentas. Inténtalo nuevamente."
        });
    }
};

// Renderizar las cuentas disponibles
const renderAccounts = (accounts) => {
    if (!depositAccounts) return;

    if (!accounts.length) {
        depositAccounts.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info mb-0">
                    No tienes cuentas activas disponibles para realizar depósitos.
                </div>
            </div>
        `;
        return;
    }

    depositAccounts.innerHTML = accounts.map(account => {
        const accountTypes = {
            savings: "Cuenta de ahorros",
            checking: "Cuenta corriente"
        };

        const accountType = accountTypes[account.type] || "Cuenta bancaria";

        return `
            <div class="col-md-6">
                <div class="card h-100">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start mb-3">
                            <div class="rounded-circle p-3 bg-success-subtle text-success">
                                <i class="bi bi-piggy-bank fs-4"></i>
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
                            data-account-number="${escapeHTML(account.number)}"
                            data-account-type="${escapeHTML(accountType)}"
                            data-bs-toggle="modal"
                            data-bs-target="#depositModal"
                        >
                            <i class="bi bi-plus-circle me-2"></i>
                            Depositar
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
};

// Seleccionar la cuenta para el depósito
depositAccounts?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-account-id]");

    if (!button) return;

    try {
        const accounts = await getAcountsByUserId(userId);

        selectedAccount = accounts.find(
            account => String(account.id) === button.dataset.accountId
        );

        if (!selectedAccount || selectedAccount.status !== "active") {
            depositModal?.hide();

            await Swal.fire({
                icon: "error",
                title: "Cuenta no disponible",
                text: "La cuenta seleccionada no está disponible para depósitos."
            });

            return;
        }

        const accountInfo = document.querySelector("#selectedAccount");
        const accountIdInput = document.querySelector("#depositAccountId");

        if (accountInfo) {
            accountInfo.textContent =
                `${button.dataset.accountType} - **** ${String(selectedAccount.number).slice(-4)}`;
        }

        if (accountIdInput) {
            accountIdInput.value = selectedAccount.id;
        }

    } catch (error) {
        console.error("Error al seleccionar la cuenta:", error);

        depositModal?.hide();

        Swal.fire({
            icon: "error",
            title: "Error",
            text: "No fue posible consultar la cuenta seleccionada."
        });
    }
});

// Procesar el formulario de depósito
depositForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedAccount) {
        Swal.fire({
            icon: "error",
            title: "Selecciona una cuenta",
            text: "Debes seleccionar una cuenta antes de continuar."
        });
        return;
    }

    const amountInput = document.querySelector("#depositAmount");
    const descriptionInput = document.querySelector("#depositDescription");

    const amount = Number(amountInput.value);
    const description = descriptionInput.value.trim();

    // Validar monto
    if (
        amountInput.value.trim() === "" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        Swal.fire({
            icon: "warning",
            title: "Monto inválido",
            text: "Ingresa un monto numérico mayor que cero."
        });

        amountInput.focus();
        return;
    }

    if (!Number.isSafeInteger(amount)) {
        Swal.fire({
            icon: "warning",
            title: "Monto inválido",
            text: "Ingresa un monto válido en pesos colombianos, sin decimales."
        });

        amountInput.focus();
        return;
    }

    // Mostrar resumen y solicitar confirmación
    const confirmation = await Swal.fire({
        icon: "question",
        title: "Confirmar depósito",
        html: `
            <div class="text-start">
                <p class="mb-2">
                    <strong>Cuenta:</strong><br>
                    ${escapeHTML(selectedAccount.number)}
                </p>

                <p class="mb-2">
                    <strong>Monto:</strong><br>
                    <span class="fs-4 text-success fw-bold">
                        ${formatCurrency(amount)}
                    </span>
                </p>

                <p class="mb-0">
                    <strong>Descripción:</strong><br>
                    ${escapeHTML(description || "Depósito")}
                </p>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: "Confirmar depósito",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#00432f",
        reverseButtons: true
    });

    if (!confirmation.isConfirmed) return;

    await executeDeposit(amount, description);
});

// Ejecutar el depósito
const executeDeposit = async (amount, description) => {
    const confirmButton = document.querySelector("#confirmDeposit");

    try {
        if (confirmButton) {
            confirmButton.disabled = true;
        }

        Swal.fire({
            title: "Procesando depósito",
            text: "Por favor, espera...",
            allowOutsideClick: false,
            allowEscapeKey: false,
            didOpen: () => Swal.showLoading()
        });

        // Consultar nuevamente la cuenta antes de actualizarla
        const account = await getAccountById(selectedAccount.id);

        if (!account || account.status !== "active") {
            throw new Error("La cuenta ya no está disponible.");
        }

        const newBalance = Number(account.balance) + amount;

        if (!Number.isSafeInteger(newBalance)) {
            throw new Error("El saldo resultante no es válido.");
        }

        // Actualizar el saldo de la cuenta
        await updateAccount(account.id, {
            balance: newBalance
        });

        // Registrar el movimiento
        try {
            await createTransaction({
                accountId: Number(account.id),
                type: "deposit",
                amount,
                description: description || "Depósito",
                targetAccount: null,
                balanceAfter: newBalance,
                date: new Date().toISOString()
            });
        } catch (transactionError) {
            // Intentar restaurar el saldo si falla el registro
            try {
                await updateAccount(account.id, {
                    balance: account.balance
                });
            } catch (rollbackError) {
                console.error("No fue posible restaurar el saldo:", rollbackError);
            }

            throw transactionError;
        }

        selectedAccount.balance = newBalance;

        depositModal?.hide();
        depositForm?.reset();

        // Mostrar comprobante
        await Swal.fire({
            icon: "success",
            title: "¡Depósito realizado!",
            html: `
                <div class="text-start">
                    <div class="text-center mb-3">
                        <i class="bi bi-check-circle-fill text-success display-4"></i>
                        <h4 class="text-success fw-bold mt-2">
                            ${formatCurrency(amount)}
                        </h4>
                        <p class="text-secondary mb-0">
                            Depósito exitoso
                        </p>
                    </div>

                    <hr>

                    <p class="mb-2">
                        <strong>Cuenta:</strong><br>
                        ${escapeHTML(account.number)}
                    </p>

                    <p class="mb-2">
                        <strong>Descripción:</strong><br>
                        ${escapeHTML(description || "Depósito")}
                    </p>

                    <p class="mb-2">
                        <strong>Fecha:</strong><br>
                        ${new Intl.DateTimeFormat("es-CO", {
                dateStyle: "long",
                timeStyle: "short"
            }).format(new Date())}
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
        initializeDepositPage();

    } catch (error) {
        console.error("Error al realizar el depósito:", error);

        Swal.fire({
            icon: "error",
            title: "No se pudo completar el depósito",
            text: error.message || "Ocurrió un error al procesar la operación."
        });

    } finally {
        if (confirmButton) {
            confirmButton.disabled = false;
        }
    }
};

// Obtener una cuenta por su ID
const getAccountById = async (id) => {
    const accounts = await getAcountsByUserId(userId);

    return accounts.find(
        account => String(account.id) === String(id)
    );
};

// Inicializar página
initializeDepositPage();