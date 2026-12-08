import {
    getAcountsByUserId,
    getUserById,
    getTransactionsByAccount
} from "./api.js";

const userId = localStorage.getItem('id') || 1;

export const getDashboardData = async () => {
    try {

        const [user, accounts] = await Promise.all([
            getUserById(userId),
            getAcountsByUserId(userId)
        ]);


        const transactionsByAccount = await Promise.all(
            accounts.map(account =>
                getTransactionsByAccount(account.id)
            )
        );

        const transactions = transactionsByAccount.flat();

        return {
            user,
            accounts,
            transactions
        };

    } catch (error) {
        console.error("Error al obtener los datos del dashboard:", error);
        throw error;
    }
}

const loadDashboard = async () => {
    try {
        const { user, accounts, transactions } = await getDashboardData();

        console.log("Usuario:", user);
        console.log("Cuentas:", accounts);
        console.log("Transacciones:", transactions);

    } catch (error) {
        console.error(error);
    }
};

loadDashboard();