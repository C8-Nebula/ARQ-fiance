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
        const nameHi = document.getElementById('nameHi')
        const userNav = document.getElementById('userNav')
        const { user, accounts, transactions } = await getDashboardData();

        const recentTransactions = [...transactions]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 5);

        nameHi.textContent = user.name.split(" ")[0]
        userNav.textContent = user.name
        sessionStorage.setItem('username', user.name)

        renderBalance(accounts)
        renderAccounts(accounts)
        renderTransactions(recentTransactions)

    } catch (error) {
        console.error(error);
    }
};

const renderBalance = (accounts) => {
    const countAccounts = document.getElementById('countAccounts')
    const balance = document.getElementById('balance')

    const activeAccounts = accounts.filter(account => account.status === "active")
    countAccounts.textContent = activeAccounts.length

    const totalBalance = activeAccounts.reduce((total, account) => total + account.balance, 0);

    balance.textContent = formatCurrency(totalBalance)


}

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

const renderTransactions = (transactions) => {
    const tbodyTransactions = document.querySelector('#transactions tbody');

    if (!tbodyTransactions) return;

    const transactionTypes = {
        deposit: {
            name: 'Depósito',
            icon: 'bi-arrow-down-left',
            color: 'success',
            sign: '+'
        },
        withdrawal: {
            name: 'Retiro',
            icon: 'bi-arrow-up-right',
            color: 'danger',
            sign: '-'
        },
        transfer: {
            name: 'Transferencia',
            icon: 'bi-arrow-left-right',
            color: 'primary',
            sign: '+'
        }
    };

    const formatDate = (date) => {
        return new Intl.DateTimeFormat('es-CO', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(new Date(date));
    };

    if (!transactions.length) {
        tbodyTransactions.innerHTML = `
            <tr>
                <td colspan="4" class="text-center py-4 text-secondary">
                    No hay movimientos para mostrar.
                </td>
            </tr>
        `;
        return;
    }

    tbodyTransactions.innerHTML = transactions.map(transaction => {

        const type = transactionTypes[transaction.type] || {
            name: 'Movimiento',
            icon: 'bi-arrow-left-right',
            color: 'secondary',
            sign: ''
        };

        return `
            <tr>

                <td class="ps-4">
                    <div class="d-flex align-items-center gap-3">

                        <div class="rounded-circle p-2 bg-${type.color}-subtle text-${type.color}">
                            <i class="bi ${type.icon}"></i>
                        </div>

                        <div>
                            <p class="fw-semibold mb-0">
                                ${transaction.description}
                            </p>
                        </div>

                    </div>
                </td>

                <td>
                    <span class="badge bg-${type.color}-subtle text-${type.color}">
                        ${type.name}
                    </span>
                </td>

                <td>
                    <small>${formatDate(transaction.date)}</small>
                </td>

                <td class="text-end pe-4 text-${type.color} fw-semibold">
                    ${type.sign} ${formatCurrency(transaction.amount)}
                </td>

            </tr>
        `;
    }).join('');
};

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0
    }).format(amount);
};

loadDashboard();