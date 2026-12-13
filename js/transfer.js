import {
    getUserById, getTransferAccounts, getTransferAccountById,
    getTransferAccountByNumber, updateAccount, createTransaction,
    getTransferMovements, deleteTransferMovement
} from "./api.js";

// Mismo usuario de demostración y formato COP que deposit.js y withdraw.js.
const userId = localStorage.getItem("id") || 1;
const pendingKey = `arq.pendingTransfer.${userId}`;
const $ = selector => document.querySelector(selector);
let accounts = [];
let selectedAccount = null;
let externalAccount = null;
let busy = false;
let searchVersion = 0;
let unresolved = sessionStorage.getItem(pendingKey);

const money = value => new Intl.NumberFormat("es-CO", {
    style: "currency", currency: "COP", maximumFractionDigits: 0
}).format(value);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
})[character]);
const sameId = (a, b) => String(a) === String(b);
const accountType = account => ({ savings: "Cuenta de ahorros", checking: "Cuenta corriente", current: "Cuenta corriente" })[account.type] || "Cuenta bancaria";
const masked = account => `**** ${String(account.number).slice(-4)}`;
const destinationType = () => $("input[name=destinationType]:checked").value;
const alertMessage = options => Swal.fire({
    confirmButtonText: "Aceptar", confirmButtonColor: "#00432f",
    allowOutsideClick: false, allowEscapeKey: false, ...options
});
const progress = value => {
    $("#transferProgress").style.width = `${value}%`;
    $("#transferProgress").setAttribute("aria-valuenow", value);
};

function setBusy(value) {
    busy = value;
    $("#transferFields").disabled = value || Boolean(unresolved);
    $("#reloadAccounts").disabled = value || Boolean(unresolved);
    document.querySelectorAll("[data-account-id]").forEach(button => { button.disabled = value || Boolean(unresolved); });
}

async function loadAccounts() {
    const [user, result] = await Promise.all([getUserById(userId), getTransferAccounts(userId)]);
    $("#userNav").textContent = user.name;
    accounts = result.filter(account => sameId(account.userId, userId) && account.status === "active");
    $("#transferAccounts").innerHTML = accounts.length ? accounts.map(account => `
        <div class="col-md-6 col-xl-4"><div class="card h-100"><div class="card-body p-4">
            <div class="d-flex justify-content-between mb-3"><i class="bi bi-wallet2 fs-3 text-success"></i><span class="badge text-bg-success align-self-start">Activa</span></div>
            <h3 class="h6 text-secondary">${escapeHTML(accountType(account))}</h3>
            <p class="fw-semibold">${escapeHTML(masked(account))}</p>
            <p class="small text-secondary mb-1">Saldo disponible</p><p class="h4 fw-bold mb-4">${money(account.balance)}</p>
            <button type="button" class="btn btn-primary w-100" data-account-id="${escapeHTML(account.id)}">Transferir</button>
        </div></div></div>`).join("") : '<div class="col-12"><div class="alert alert-info mb-0">No tienes cuentas activas disponibles para transferir.</div></div>';
    setBusy(busy);
}

async function refreshAccounts() {
    try { await loadAccounts(); }
    catch {
        $("#transferAccounts").innerHTML = '<div class="col-12"><div class="alert alert-danger">No fue posible cargar tus cuentas. Usa Actualizar cuentas para volver a intentarlo.</div></div>';
        await alertMessage({ icon: "error", title: "Error al cargar las cuentas", text: "No fue posible consultar tus cuentas." });
    }
}

function resetDestination() {
    searchVersion++;
    externalAccount = null;
    $("#destinationResult").textContent = "Busca una cuenta activa dentro de la plataforma.";
}

function showDestinationFields() {
    resetDestination();
    const own = destinationType() === "own";
    $("#ownDestination").hidden = !own;
    $("#externalDestination").hidden = own;
}

$("#transferAccounts").addEventListener("click", async event => {
    const button = event.target.closest("[data-account-id]");
    if (!button || busy || unresolved) return;
    setBusy(true);
    try {
        const account = await getTransferAccountById(button.dataset.accountId);
        if (!sameId(account.userId, userId) || account.status !== "active") throw new Error("La cuenta de origen ya no está disponible.");
        selectedAccount = account;
        $("#transferForm").reset();
        const destinations = accounts.filter(item => !sameId(item.id, account.id));
        $("#destinationAccount").replaceChildren(new Option("Selecciona otra cuenta activa", ""), ...destinations.map(item => new Option(`${accountType(item)} · ${masked(item)}`, String(item.id))));
        $("#ownDestinationHelp").textContent = destinations.length ? "La cuenta de origen no puede ser también el destino." : "No tienes otra cuenta activa. Puedes transferir a un tercero.";
        $("#selectedAccount").textContent = `${accountType(account)} · ${account.number}`;
        $("#availableBalance").textContent = money(account.balance);
        $("#transferDetails").hidden = false;
        showDestinationFields();
        progress(66);
        $("#transferDetails").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) { await alertMessage({ icon: "error", title: "Cuenta no disponible", text: error.message }); }
    finally { setBusy(false); }
});

document.querySelectorAll("[name=destinationType]").forEach(input => input.addEventListener("change", showDestinationFields));
$("#destinationNumber").addEventListener("input", resetDestination);
$("#searchDestination").addEventListener("click", async () => {
    const number = $("#destinationNumber").value.trim();
    if (!number) { await alertMessage({ icon: "warning", title: "Número requerido", text: "Ingresa el número de cuenta del tercero." }); return; }
    const version = ++searchVersion;
    externalAccount = null;
    $("#searchDestination").disabled = true;
    try {
        const account = await getTransferAccountByNumber(number);
        if (version !== searchVersion) return;
        if (!account) throw new Error("No existe una cuenta con ese número.");
        if (sameId(account.id, selectedAccount.id)) throw new Error("No puedes transferir a la misma cuenta.");
        if (sameId(account.userId, userId)) throw new Error("Esta cuenta es tuya. Selecciona la opción A una cuenta propia.");
        if (account.status !== "active") throw new Error("La cuenta de destino no está activa.");
        externalAccount = account;
        $("#destinationResult").textContent = `Cuenta encontrada: ${account.number} · ${accountType(account)} · Activa`;
    } catch (error) {
        if (version !== searchVersion) return;
        $("#destinationResult").textContent = error.message;
        await alertMessage({ icon: "warning", title: "Destino no disponible", text: error.message });
    } finally { $("#searchDestination").disabled = false; }
});

function validateTransfer(source, target, amount, kind) {
    if (!source || !target) throw new Error("Selecciona una cuenta de origen y una de destino.");
    if (!sameId(source.userId, userId)) throw new Error("La cuenta de origen no pertenece al usuario.");
    if (sameId(source.id, target.id)) throw new Error("No puedes transferir a la misma cuenta.");
    if (source.status !== "active" || target.status !== "active") throw new Error("Las dos cuentas deben estar activas.");
    if ((kind === "own") !== sameId(target.userId, userId)) throw new Error("La cuenta de destino no corresponde al tipo de transferencia seleccionado.");
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Ingresa un monto entero mayor que cero, sin puntos ni comas.");
    if (![source.balance, target.balance].every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error("El saldo de una cuenta no es válido. No se puede realizar la operación.");
    if (amount > source.balance) throw new Error("Saldo insuficiente para realizar esta transferencia.");
    if (!Number.isSafeInteger(target.balance + amount)) throw new Error("El monto supera el límite admitido para la cuenta de destino.");
}

function summary(source, target, amount, description, kind) {
    return `<div class="text-start text-break">
        <p><strong>Tipo:</strong> ${kind === "own" ? "Entre cuentas propias" : "A un tercero"}</p>
        <p><strong>Cuenta de origen:</strong><br>${escapeHTML(source.number)}</p>
        <p><strong>Cuenta de destino:</strong><br>${escapeHTML(target.number)}</p>
        <p><strong>Monto:</strong><br><span class="fs-4 fw-bold text-success">${money(amount)}</span></p>
        <p><strong>Descripción:</strong><br>${escapeHTML(description || "Transferencia")}</p>
        <hr><p class="mb-0"><strong>Saldo de origen después:</strong> ${money(source.balance - amount)}</p>
        ${kind === "own" ? `<p class="mt-2 mb-0"><strong>Saldo de destino después:</strong> ${money(target.balance + amount)}</p>` : ""}
    </div>`;
}

function foreignKey(id) {
    const value = String(id);
    return /^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : id;
}

async function compensateTransfer(attempts, transferId) {
    const movements = await getTransferMovements(transferId);
    for (const movement of movements) await deleteTransferMovement(movement.id);
    for (const attempt of [...attempts].reverse()) {
        const current = await getTransferAccountById(attempt.account.id);
        if (current.balance === attempt.account.balance) continue;
        if (current.balance !== attempt.nextBalance) throw new Error("El saldo cambió durante la recuperación.");
        await updateAccount(attempt.account.id, { balance: attempt.account.balance });
    }
    const restored = await Promise.all(attempts.map(item => getTransferAccountById(item.account.id)));
    if (restored.some((account, index) => account.balance !== attempts[index].account.balance) || (await getTransferMovements(transferId)).length) {
        throw new Error("No se pudo verificar la restauración.");
    }
}

async function executeTransfer(source, target, amount, description, kind) {
    const [freshSource, freshTarget] = await Promise.all([getTransferAccountById(source.id), getTransferAccountById(target.id)]);
    validateTransfer(freshSource, freshTarget, amount, kind);
    if (freshSource.balance !== source.balance || freshTarget.balance !== target.balance || String(freshSource.number) !== String(source.number) || String(freshTarget.number) !== String(target.number)) {
        throw new Error("Los datos de las cuentas cambiaron. Actualiza las cuentas y revisa nuevamente el resumen.");
    }
    const transferId = crypto.randomUUID();
    const date = new Date().toISOString();
    const attempts = [];
    // Guardar la referencia antes de enviar cambios protege también frente a recargas.
    sessionStorage.setItem(pendingKey, transferId);
    try {
        attempts.push({ account: source, nextBalance: source.balance - amount });
        await updateAccount(source.id, { balance: source.balance - amount });
        attempts.push({ account: target, nextBalance: target.balance + amount });
        await updateAccount(target.id, { balance: target.balance + amount });

        const common = { operation: "transfer", transferId, amount, date };
        await createTransaction({ ...common, accountId: foreignKey(source.id), type: "withdrawal", direction: "sent", description: `Transferencia enviada${description ? `: ${description}` : ""}`, targetAccount: String(target.number), balanceAfter: source.balance - amount });
        await createTransaction({ ...common, accountId: foreignKey(target.id), type: "deposit", direction: "received", description: `Transferencia recibida${description ? `: ${description}` : ""}`, targetAccount: String(source.number), balanceAfter: target.balance + amount });
        sessionStorage.removeItem(pendingKey);
        return { transferId, date };
    } catch {
        try {
            await compensateTransfer(attempts, transferId);
            sessionStorage.removeItem(pendingKey);
        } catch {
            unresolved = transferId;
            throw new Error(`No se pudo verificar el estado final. No repitas la operación; solicita revisión con la referencia ${transferId}.`);
        }
        throw new Error("La transferencia no se completó. Los saldos fueron restaurados y no quedaron movimientos de esta operación.");
    }
}

$("#transferForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || unresolved) return;
    setBusy(true);
    try {
        const rawAmount = $("#transferAmount").value.trim();
        if (!/^\d+$/.test(rawAmount)) throw new Error("Ingresa un monto entero mayor que cero, sin puntos ni comas.");
        const amount = Number(rawAmount);
        const description = $("#transferDescription").value.trim();
        const kind = destinationType();
        const targetId = kind === "own" ? $("#destinationAccount").value : externalAccount?.id;
        if (!selectedAccount || targetId == null || targetId === "") throw new Error(kind === "own" ? "Selecciona una cuenta de destino." : "Busca y verifica la cuenta del tercero antes de continuar.");
        const [source, target] = await Promise.all([getTransferAccountById(selectedAccount.id), getTransferAccountById(targetId)]);
        validateTransfer(source, target, amount, kind);
        const details = summary(source, target, amount, description, kind);
        const confirmation = await alertMessage({ icon: "question", title: "Confirmar transferencia", html: details, showCancelButton: true, confirmButtonText: "Confirmar transferencia", cancelButtonText: "Cancelar", reverseButtons: true });
        if (!confirmation.isConfirmed) return;
        Swal.fire({ title: "Procesando transferencia", text: "Espera sin cerrar ni recargar esta página.", allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading() });
        const receipt = await executeTransfer(source, target, amount, description, kind);
        const receiptHTML = `${details}<hr><p class="text-break"><strong>Referencia:</strong> ${escapeHTML(receipt.transferId)}</p><p><strong>Fecha:</strong> ${escapeHTML(new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short" }).format(new Date(receipt.date)))}</p>`;
        $("#receiptContent").innerHTML = receiptHTML;
        $("#transferReceipt").hidden = false;
        $("#transferDetails").hidden = true;
        $("#transferForm").reset();
        selectedAccount = null;
        resetDestination();
        progress(100);
        await alertMessage({ icon: "success", title: "¡Transferencia realizada!", html: receiptHTML, confirmButtonText: "Finalizar" });
        await refreshAccounts();
    } catch (error) {
        await alertMessage({ icon: "error", title: unresolved ? "Operación pendiente de revisión" : "No se pudo completar la transferencia", text: error instanceof TypeError ? "No se pudo conectar con el servidor. Revisa tu conexión." : error.message });
    } finally { setBusy(false); }
});

$("#cancelTransfer").addEventListener("click", () => {
    if (busy) return;
    $("#transferDetails").hidden = true;
    selectedAccount = null;
    resetDestination();
    progress(33);
});
$("#reloadAccounts").addEventListener("click", async () => {
    if (busy || unresolved) return;
    selectedAccount = null;
    $("#transferDetails").hidden = true;
    setBusy(true);
    await refreshAccounts();
    setBusy(false);
    progress(33);
});

await refreshAccounts();
if (unresolved) {
    setBusy(false);
    await alertMessage({ icon: "warning", title: "Operación pendiente de revisión", text: `Hay una operación sin verificar: ${unresolved}. No la repitas; solicita revisar los saldos y movimientos con esa referencia.` });
}
