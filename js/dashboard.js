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

        const recentTransactions = [...transactions]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 5);

        renderAccounts(accounts)
        console.log("Usuario:", user);
        console.log("Cuentas:", accounts);
        console.log("Transacciones:", transactions);

    } catch (error) {
        console.error(error);
    }
};

const renderAccounts = (accounts) => {
    const accountsList = document.getElementById('accounts');

    if (!accountsList) return;

    if (!accounts.length) {
        accountsList.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info mb-0">
                    No tienes cuentas registradas.
                </div>
            </div>
        `;
        return;
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            maximumFractionDigits: 0
        }).format(amount);
    };

    const accountTypes = {
        savings: {
            name: 'Cuenta de ahorros',
            icon: 'bi-piggy-bank'
        },
        checking: {
            name: 'Cuenta corriente',
            icon: 'bi-wallet2'
        }
    };

    accountsList.innerHTML = accounts.map(account => {
        const type = accountTypes[account.type] || {
            name: 'Cuenta bancaria',
            icon: 'bi-bank'
        };

        const maskedNumber = `**** **** ${account.number.slice(-4)}`;

        const isActive = account.status === 'active';

        return `
            <div class="col-12 col-md-6 col-xl-4">

                <div class="card h-100">

                    <div class="card-body p-4">

                        <div class="d-flex justify-content-between align-items-center mb-4">

                            <div class="d-flex align-items-center gap-3">

                                <div class="rounded-3 p-3"
                                    style="background: var(--arq-green-soft);">

                                    <i class="bi ${type.icon} fs-4"
                                        style="color: var(--arq-green);"></i>

                                </div>

                                <div>
                                    <h6 class="fw-bold mb-1">
                                        ${type.name}
                                    </h6>

                                    <span class="badge ${isActive ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}">
                                        ${isActive ? 'Activa' : 'Inactiva'}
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
                                        <a class="dropdown-item" href="#">
                                            Ver detalles
                                        </a>
                                    </li>

                                    <li>
                                        <a class="dropdown-item" href="#">
                                            Ver movimientos
                                        </a>
                                    </li>

                                </ul>
                            </div>

                        </div>

                        <p class="text-secondary small mb-1">
                            Número de cuenta
                        </p>

                        <p class="fw-semibold mb-4">
                            ${maskedNumber}
                        </p>

                        <hr>

                        <p class="text-secondary small mb-1">
                            Saldo disponible
                        </p>

                        <h4 class="fw-bold mb-0">
                            ${formatCurrency(account.balance)}
                        </h4>

                    </div>

                </div>

            </div>
        `;
    }).join('');
};

loadDashboard();