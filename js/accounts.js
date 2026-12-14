import {
    getUserById,
    getAcountsByUserId,
    getAllAccounts,
    createAccount,
    updateAccount,
    getTransactionsByAccount
} from "./api.js";

const userId = localStorage.getItem("id") || 1;
const ITEMS_PER_PAGE = 10;

let userAccounts = [];
let allUserTransactions = [];
let filteredTransactions = [];
let currentPage = 1;
let selectedAccountId = null;

const accountTypes = {
    savings: {
        name: "Cuenta de ahorros",
        icon: "bi-piggy-bank"
    },
    checking: {
        name: "Cuenta corriente",
        icon: "bi-wallet2"
    }
};

// Normaliza tipos (incluyendo transferencias enviadas/recibidas o retiros)
const resolveTransactionMeta = (tx, accountId) => {
    const rawType = String(tx.type || "").toLowerCase();
    const desc = String(tx.description || "").toLowerCase();

    if (rawType === "deposit" || rawType === "ingreso") {
        return { name: "Depósito", icon: "bi-arrow-down-left", color: "success", sign: "+", flow: "in" };
    }

    if (rawType === "withdrawal" || rawType === "withdraw" || rawType === "egreso") {
        return { name: "Retiro", icon: "bi-arrow-up-right", color: "danger", sign: "-", flow: "out" };
    }

    if (rawType === "transfer_in" || rawType === "transferencia_recibida") {
        return { name: "Transferencia recibida", icon: "bi-arrow-down-left", color: "success", sign: "+", flow: "in" };
    }

    if (rawType === "transfer_out" || rawType === "transferencia_enviada") {
        return { name: "Transferencia enviada", icon: "bi-arrow-up-right", color: "danger", sign: "-", flow: "out" };
    }

    if (rawType === "transfer" || rawType === "transferencia") {
        const isOutgoing =
            tx.direction === "out" ||
            (tx.fromAccountId != null && String(tx.fromAccountId) === String(accountId)) ||
            desc.includes("enviada") ||
            desc.includes("hacia") ||
            desc.includes("a cuenta");

        if (isOutgoing) {
            return { name: "Transferencia enviada", icon: "bi-arrow-up-right", color: "danger", sign: "-", flow: "out" };
        }
        return { name: "Transferencia recibida", icon: "bi-arrow-down-left", color: "success", sign: "+", flow: "in" };
    }

    const isNegative = Number(tx.amount) < 0;
    return {
        name: "Movimiento",
        icon: "bi-arrow-left-right",
        color: isNegative ? "danger" : "success",
        sign: isNegative ? "-" : "+",
        flow: isNegative ? "out" : "in"
    };
};

// Formateador de moneda local (COP)
const formatCurrency = (amount) => {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    }).format(Math.abs(Number(amount || 0)));
};

const formatDate = (date) => {
    if (!date) return "-";
    return new Intl.DateTimeFormat("es-CO", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(new Date(date));
};

const toIsoDay = (date) => {
    if (!date) return "";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return String(date).slice(0, 10);
    return parsed.toISOString().slice(0, 10);
};

// Cargar cuentas + movimientos
const initAccountsAndHistory = async () => {
    try {
        const [user, accounts] = await Promise.all([
            getUserById(userId),
            getAcountsByUserId(userId)
        ]);

        const userNav = document.getElementById("userNav");
        if (userNav && user?.name) userNav.textContent = user.name;

        userAccounts = accounts;
        renderAccounts(userAccounts);
        populateAccountFilter(userAccounts);

        await loadAllUserTransactions(userAccounts);
        applyFiltersAndRender();
        handleQueryParams();
    } catch (error) {
        console.error("Error al cargar datos:", error);
        Swal.fire({
            icon: "error",
            title: "Error de conexión",
            text: "No se pudieron cargar las cuentas y movimientos."
        });
    }
};

// Obtener movimientos de todas las cuentas del usuario
const loadAllUserTransactions = async (accounts) => {
    if (!accounts.length) {
        allUserTransactions = [];
        return;
    }

    const results = await Promise.all(
        accounts.map(async (acc) => {
            const txs = await getTransactionsByAccount(acc.id);
            return txs.map(tx => ({
                ...tx,
                accountId: tx.accountId ?? acc.id,
                accountNumber: acc.number
            }));
        })
    );

    allUserTransactions = results
        .flat()
        .sort((a, b) => new Date(b.date) - new Date(a.date));
};

// Llenar selector de cuentas en M5
const populateAccountFilter = (accounts) => {
    const select = document.getElementById("filterAccount");
    if (!select) return;

    const currentVal = select.value;
    select.innerHTML = `<option value="all">Todas las cuentas</option>` + accounts.map(acc => {
        const typeName = accountTypes[acc.type]?.name || "Cuenta";
        const last4 = String(acc.number || "").slice(-4);
        return `<option value="${acc.id}">${typeName} (•••• ${last4})</option>`;
    }).join("");

    if ([...select.options].some(opt => opt.value === currentVal)) {
        select.value = currentVal;
    }
};

// M3: Pintar tarjetas de cuentas
const renderAccounts = (accounts) => {
    const accountsList = document.getElementById("accountsList");
    const blockedAlert = document.getElementById("blockedAlert");
    if (!accountsList) return;

    const hasBlocked = accounts.some(acc => acc.status === "blocked");
    if (blockedAlert) {
        blockedAlert.classList.toggle("d-none", !hasBlocked);
        blockedAlert.classList.toggle("d-flex", hasBlocked);
    }

    if (!accounts.length) {
        accountsList.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info mb-0">
                    No tienes cuentas registradas. Usa el botón <strong>"Abrir nueva cuenta"</strong> para crear una.
                </div>
            </div>
        `;
        return;
    }

    accountsList.innerHTML = accounts.map(account => {
        const type = accountTypes[account.type] || {
            name: "Cuenta bancaria",
            icon: "bi-bank"
        };

        const rawNumber = String(account.number || "");
        const maskedNumber = `**** **** ${rawNumber.slice(-4)}`;
        const isActive = account.status === "active";

        return `
            <div class="col-12 col-md-6 col-xl-4 animate__animated animate__fadeIn">
                <div class="card h-100 ${!isActive ? "border-warning" : ""}">
                    <div class="card-body p-4">
                        <div class="d-flex justify-content-between align-items-center mb-4">
                            <div class="d-flex align-items-center gap-3">
                                <div class="rounded-3 p-3" style="background: var(--arq-green-soft);">
                                    <i class="bi ${type.icon} fs-4" style="color: var(--arq-green);"></i>
                                </div>
                                <div>
                                    <h6 class="fw-bold mb-1">${type.name}</h6>
                                    <span class="badge ${isActive ? "bg-success-subtle text-success" : "bg-danger-subtle text-danger"}">
                                        ${isActive ? "Activa" : "Bloqueada"}
                                    </span>
                                </div>
                            </div>

                            <div class="dropdown">
                                <button class="btn btn-light btn-sm"
                                    data-bs-toggle="dropdown"
                                    aria-label="Opciones de cuenta">
                                    <i class="bi bi-three-dots-vertical"></i>
                                </button>

                                <ul class="dropdown-menu dropdown-menu-end">
                                    <li>
                                        <button class="dropdown-item btn-open-detail" data-id="${account.id}">
                                            Ver detalles
                                        </button>
                                    </li>
                                    <li>
                                        <button class="dropdown-item btn-open-detail" data-id="${account.id}">
                                            Ver movimientos
                                        </button>
                                    </li>
                                    <li><hr class="dropdown-divider"></li>
                                    <li>
                                        <button class="dropdown-item ${isActive ? "text-danger" : "text-success"} btn-quick-toggle" data-id="${account.id}">
                                            ${isActive ? "Bloquear cuenta" : "Desbloquear cuenta"}
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        <p class="text-secondary small mb-1">Número de cuenta</p>
                        <p class="fw-semibold mb-4">${maskedNumber}</p>

                        <hr>

                        <p class="text-secondary small mb-1">Saldo disponible</p>
                        <h4 class="fw-bold mb-0">${formatCurrency(account.balance)}</h4>
                    </div>
                </div>
            </div>
        `;
    }).join("");

    document.querySelectorAll(".btn-open-detail").forEach(btn => {
        btn.addEventListener("click", () => openAccountDetail(btn.dataset.id));
    });

    document.querySelectorAll(".btn-quick-toggle").forEach(btn => {
        btn.addEventListener("click", () => toggleAccountStatus(btn.dataset.id));
    });
};

// M3: Generar número único automático
const generateUniqueAccountNumber = async (type) => {
    const allAccounts = await getAllAccounts();
    const existingNumbers = new Set(allAccounts.map(acc => String(acc.number)));
    const prefix = type === "checking" ? "20" : "10";

    let newNumber = "";
    do {
        const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
        newNumber = `${prefix}${randomDigits}`;
    } while (existingNumbers.has(newNumber));

    return newNumber;
};

// M3: Apertura de nueva cuenta
const setupCreateAccountForm = () => {
    const form = document.getElementById("openAccountForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const type = document.getElementById("accountType").value;
        if (!type) return;

        try {
            const number = await generateUniqueAccountNumber(type);
            const newAccount = {
                userId: Number(userId) || userId,
                number,
                type,
                balance: 0,
                status: "active",
                createdAt: new Date().toISOString()
            };

            await createAccount(newAccount);

            const modalEl = document.getElementById("openAccountModal");
            const modalInstance = bootstrap.Modal.getInstance(modalEl);
            if (modalInstance) modalInstance.hide();
            form.reset();

            await Swal.fire({
                icon: "success",
                title: "¡Cuenta creada!",
                text: `Tu nueva cuenta número ${number} ya está activa con saldo $ 0.`
            });

            userAccounts = await getAcountsByUserId(userId);
            renderAccounts(userAccounts);
            populateAccountFilter(userAccounts);
            await loadAllUserTransactions(userAccounts);
            applyFiltersAndRender();
        } catch (error) {
            console.error("Error al crear cuenta:", error);
            Swal.fire({
                icon: "error",
                title: "No se pudo crear la cuenta",
                text: "Intenta nuevamente en unos segundos."
            });
        }
    });
};

// M3: Modal de detalle de cuenta + movimientos
const openAccountDetail = async (accountId) => {
    const account = userAccounts.find(acc => String(acc.id) === String(accountId));
    if (!account) return;

    selectedAccountId = account.id;
    const type = accountTypes[account.type] || { name: "Cuenta bancaria" };
    const isActive = account.status === "active";

    document.getElementById("accountDetailModalLabel").textContent = type.name;
    document.getElementById("detailSubtitle").textContent = `Número completo: ${account.number}`;

    document.getElementById("accountDetailSummary").innerHTML = `
        <div class="col-6 col-md-4">
            <div class="p-3 border rounded bg-light">
                <small class="text-secondary d-block">Número de cuenta</small>
                <span class="fw-bold">${account.number}</span>
            </div>
        </div>
        <div class="col-6 col-md-4">
            <div class="p-3 border rounded bg-light">
                <small class="text-secondary d-block">Saldo disponible</small>
                <span class="fw-bold">${formatCurrency(account.balance)}</span>
            </div>
        </div>
        <div class="col-12 col-md-4">
            <div class="p-3 border rounded bg-light">
                <small class="text-secondary d-block">Estado</small>
                <span class="badge ${isActive ? "bg-success" : "bg-danger"}">
                    ${isActive ? "Activa" : "Bloqueada"}
                </span>
            </div>
        </div>
    `;

    const notice = document.getElementById("detailBlockedNotice");
    notice.classList.toggle("d-none", isActive);

    const btnToggle = document.getElementById("btnToggleAccountStatus");
    btnToggle.className = isActive ? "btn btn-warning" : "btn btn-success";
    btnToggle.innerHTML = isActive
        ? '<i class="bi bi-lock me-1"></i> Bloquear cuenta'
        : '<i class="bi bi-unlock me-1"></i> Desbloquear cuenta';
    btnToggle.onclick = () => toggleAccountStatus(account.id);

    const tbody = document.querySelector("#accountDetailTransactions tbody");
    tbody.innerHTML = `
        <tr>
            <td colspan="4" class="text-center py-3 text-secondary">Cargando movimientos...</td>
        </tr>
    `;

    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById("accountDetailModal"));
    modal.show();

    try {
        const transactions = await getTransactionsByAccount(account.id);
        const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

        if (!sorted.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center py-4 text-secondary">
                        Esta cuenta aún no tiene movimientos registrados.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = sorted.map(tx => {
            const meta = resolveTransactionMeta(tx, account.id);
            return `
                <tr>
                    <td class="ps-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-${meta.color}-subtle text-${meta.color}">
                                <i class="bi ${meta.icon}"></i>
                            </span>
                            <span class="fw-semibold">${tx.description || meta.name}</span>
                        </div>
                    </td>
                    <td>
                        <span class="badge bg-${meta.color}-subtle text-${meta.color}">${meta.name}</span>
                    </td>
                    <td><small>${formatDate(tx.date)}</small></td>
                    <td class="text-end pe-3 text-${meta.color} fw-semibold">
                        ${meta.sign} ${formatCurrency(tx.amount)}
                    </td>
                </tr>
            `;
        }).join("");
    } catch (error) {
        console.error("Error cargando movimientos de cuenta:", error);
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-3 text-danger">
                    No se pudieron cargar los movimientos.
                </td>
            </tr>
        `;
    }
};

// M3: Bloquear / Desbloquear cuenta con confirmación
const toggleAccountStatus = async (accountId) => {
    const account = userAccounts.find(acc => String(acc.id) === String(accountId));
    if (!account) return;

    const willBlock = account.status === "active";
    const newStatus = willBlock ? "blocked" : "active";

    const result = await Swal.fire({
        icon: "warning",
        title: willBlock ? "¿Bloquear esta cuenta?" : "¿Desbloquear esta cuenta?",
        text: willBlock
            ? "Una cuenta bloqueada no puede hacer operaciones (depósitos, retiros ni transferencias)."
            : "La cuenta volverá a estar activa y podrá realizar operaciones normalmente.",
        showCancelButton: true,
        confirmButtonText: willBlock ? "Sí, bloquear" : "Sí, desbloquear",
        cancelButtonText: "Cancelar",
        confirmButtonColor: willBlock ? "#d33" : "#198754"
    });

    if (!result.isConfirmed) return;

    try {
        await updateAccount(account.id, { status: newStatus });

        userAccounts = await getAcountsByUserId(userId);
        renderAccounts(userAccounts);

        const detailModalEl = document.getElementById("accountDetailModal");
        if (detailModalEl.classList.contains("show") && String(selectedAccountId) === String(account.id)) {
            await openAccountDetail(account.id);
        }

        Swal.fire({
            icon: "success",
            title: willBlock ? "Cuenta bloqueada" : "Cuenta desbloqueada",
            text: willBlock
                ? "La cuenta ha sido bloqueada y no podrá operar."
                : "La cuenta vuelve a estar activa."
        });
    } catch (error) {
        console.error("Error al actualizar estado:", error);
        Swal.fire({
            icon: "error",
            title: "Error",
            text: "No se pudo cambiar el estado de la cuenta."
        });
    }
};

// M5: Filtros combinables + Paginación
const applyFiltersAndRender = () => {
    const accountVal = document.getElementById("filterAccount")?.value || "all";
    const typeVal = document.getElementById("filterType")?.value || "all";
    const dateFrom = document.getElementById("filterDateFrom")?.value || "";
    const dateTo = document.getElementById("filterDateTo")?.value || "";

    filteredTransactions = allUserTransactions.filter(tx => {
        if (accountVal !== "all" && String(tx.accountId) !== String(accountVal)) {
            return false;
        }

        const meta = resolveTransactionMeta(tx, tx.accountId);
        const rawType = String(tx.type || "").toLowerCase();

        if (typeVal !== "all") {
            if (typeVal === "deposit" && meta.name !== "Depósito" && rawType !== "deposit") return false;
            if (typeVal === "withdraw" && meta.name !== "Retiro" && !["withdraw", "withdrawal"].includes(rawType)) return false;
            if (typeVal === "transfer_in" && meta.name !== "Transferencia recibida" && rawType !== "transfer_in") return false;
            if (typeVal === "transfer_out" && meta.name !== "Transferencia enviada" && rawType !== "transfer_out") return false;
        }

        const txDay = toIsoDay(tx.date);
        if (dateFrom && txDay && txDay < dateFrom) return false;
        if (dateTo && txDay && txDay > dateTo) return false;

        return true;
    });

    const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    renderHistoryPage();
};

const renderHistoryPage = () => {
    const tbody = document.querySelector("#historyTable tbody");
    const pageInfo = document.getElementById("historyPageInfo");
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");
    if (!tbody) return;

    const total = filteredTransactions.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filteredTransactions.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    if (!pageItems.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-secondary">
                    No hay movimientos que coincidan con los filtros seleccionados.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageItems.map(tx => {
            const meta = resolveTransactionMeta(tx, tx.accountId);
            const last4 = String(tx.accountNumber || "").slice(-4);

            return `
                <tr>
                    <td class="ps-4">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-circle p-2 bg-${meta.color}-subtle text-${meta.color}">
                                <i class="bi ${meta.icon}"></i>
                            </div>
                            <div>
                                <p class="fw-semibold mb-0">${tx.description || meta.name}</p>
                            </div>
                        </div>
                    </td>
                    <td>
                        <small class="text-secondary">${last4 ? `•••• ${last4}` : "-"}</small>
                    </td>
                    <td>
                        <span class="badge bg-${meta.color}-subtle text-${meta.color}">${meta.name}</span>
                    </td>
                    <td>
                        <small>${formatDate(tx.date)}</small>
                    </td>
                    <td class="text-end pe-4 text-${meta.color} fw-semibold">
                        ${meta.sign} ${formatCurrency(tx.amount)}
                    </td>
                </tr>
            `;
        }).join("");
    }

    if (pageInfo) {
        if (!total) {
            pageInfo.textContent = "Mostrando 0 movimientos";
        } else {
            const endIdx = Math.min(startIdx + ITEMS_PER_PAGE, total);
            pageInfo.textContent = `Mostrando ${startIdx + 1}-${endIdx} de ${total} · Página ${currentPage} de ${totalPages}`;
        }
    }

    if (btnPrev) btnPrev.disabled = currentPage <= 1;
    if (btnNext) btnNext.disabled = currentPage >= totalPages;
};

const setupHistoryEvents = () => {
    ["filterAccount", "filterType", "filterDateFrom", "filterDateTo"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("change", () => {
                currentPage = 1;
                applyFiltersAndRender();
            });
        }
    });

    const btnClear = document.getElementById("btnClearFilters");
    if (btnClear) {
        btnClear.addEventListener("click", () => {
            ["filterAccount", "filterType"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "all";
            });
            ["filterDateFrom", "filterDateTo"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "";
            });
            currentPage = 1;
            applyFiltersAndRender();
        });
    }

    document.getElementById("btnPrevPage")?.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage -= 1;
            renderHistoryPage();
        }
    });

    document.getElementById("btnNextPage")?.addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE));
        if (currentPage < totalPages) {
            currentPage += 1;
            renderHistoryPage();
        }
    });
};

const handleQueryParams = () => {
    const params = new URLSearchParams(window.location.search);
    const accountId = params.get("accountId");
    if (accountId) {
        openAccountDetail(accountId);
    }
};

setupCreateAccountForm();
setupHistoryEvents();
initAccountsAndHistory();