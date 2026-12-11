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
// Registro de usuario. La validación de edad se realiza antes de llamar a esta función.
export const createUser = async (user) => {
    return await request('users', {
        method: 'POST',
        body: JSON.stringify(user),
        signal: AbortSignal.timeout(10000),
    });
};
