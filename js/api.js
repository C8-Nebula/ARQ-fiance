import { API_URL } from "./config.js";

async function request(path, options = {}) {
    const res = await fetch(`${API_URL}${path}`, {
        headers: { "Content-Type": "application/json" },
        ...options,
    });

    if (!res.ok) {
        throw new Error(`Error ${res.status}`);
    }

    if (res.status === 204) return null;
    return res.json();
}

export const getUserById = async (id) => {
    return await request(`users/${id}`)
}

export const getAcountsByUserId = async (id) => {
    return await request(`accounts?userId=${id}`)
}

export const getTransactionsByAccount = async (id) => {
    return await request(`transactions?accountId=${id}`)
}

export const updateAccount = async (id, data) => {
    return await request(`accounts/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data)
    });
};

export const createTransaction = async (transaction) => {
    return await request("transactions", {
        method: "POST",
        body: JSON.stringify(transaction)
    });
};

// Registro de usuario. La validación de edad se realiza antes de llamar a esta función.
export const createUser = async (user) => {
    return await request('users', {
        method: 'POST',
        body: JSON.stringify(user),
        signal: AbortSignal.timeout(10000),
    });
};

// Consultas de transferencias. Se comparan IDs/números como texto para conservar
// ceros iniciales y admitir el modelo mixto de IDs numéricos y cadenas.
export const getTransferAccounts = async (userId) => {
    const accounts = await request("accounts");
    return accounts.filter(account => String(account.userId) === String(userId));
};

export const getTransferAccountById = async (id) => {
    return await request(`accounts/${encodeURIComponent(id)}`);
};

export const getTransferAccountByNumber = async (number) => {
    const accounts = await request("accounts");
    const matches = accounts.filter(account => String(account.number) === String(number));
    if (matches.length > 1) throw new Error("El número de cuenta está duplicado. No se puede transferir.");
    return matches[0] || null;
};

export const getTransferMovements = async (transferId) => {
    const movements = await request("transactions");
    return movements.filter(movement => movement.transferId === transferId);
};

export const deleteTransferMovement = async (id) => {
    return await request(`transactions/${encodeURIComponent(id)}`, { method: "DELETE" });
};

//para las cuentas//
export const getAllAccounts = async () => {
    return await request("accounts");
};

export const createAccount = async (account) => {
    return await request("accounts", {
        method: "POST",
        body: JSON.stringify(account)
    });
};
export const getUserByEmail = async (email) => {
    return await request(`users?email=${encodeURIComponent(email)}`)
}
export const updateUser = async (id, data) => {
    return await request(`users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data)
    });
};