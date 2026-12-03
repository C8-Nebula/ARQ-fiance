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

