/* Dívidas em aberto: pedidos ativos com saldo a receber. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format } = window.Brownie;
    const { formatMoney, formatDate, escapeHtml } = format;

    /** Pedidos ativos com saldo, dos mais antigos aos mais recentes. */
    function getDebtOrders() {
        return store.state.orders
            .filter((order) => !order.cancelled && store.getRemainingAmount(order) > 0)
            .sort((first, second) => first.createdAt.localeCompare(second.createdAt));
    }

    function renderSummary(debtOrders) {
        const totalReceivable = debtOrders.reduce((sum, order) => sum + store.getRemainingAmount(order), 0);

        document.getElementById("debt-stats").innerHTML = `
            <article class="card stat-card">
                <dl>
                    <dt class="stat-label">Total a receber</dt>
                    <dd class="stat-value">${formatMoney(totalReceivable)}</dd>
                    <dd class="stat-note">Somente pedidos ativos</dd>
                </dl>
            </article>
            <article class="card stat-card">
                <dl>
                    <dt class="stat-label">Pedidos pendentes</dt>
                    <dd class="stat-value">${debtOrders.length}</dd>
                    <dd class="stat-note">Com saldo em aberto</dd>
                </dl>
            </article>`;
    }

    function renderTable(debtOrders) {
        const rows = debtOrders.map((order) => `
            <tr>
                <th scope="row">${escapeHtml(order.customer)}</th>
                <td>#${order.id}</td>
                <td>${formatDate(order.createdAt)}</td>
                <td class="num">${formatMoney(store.getOrderTotal(order))}</td>
                <td class="num">${formatMoney(store.getPaidAmount(order))}</td>
                <td class="num"><strong>${formatMoney(store.getRemainingAmount(order))}</strong></td>
                <td>
                    <a class="btn btn-secondary btn-small" href="pagamentos.html?pedido=${order.id}"
                        aria-label="Registrar pagamento do pedido #${order.id} de ${escapeHtml(order.customer)}">Registrar</a>
                </td>
            </tr>`);

        document.getElementById("debts-table").innerHTML = debtOrders.length ? `
            <table>
                <caption class="visually-hidden">Pedidos com saldo a receber, dos mais antigos aos mais recentes</caption>
                <thead>
                    <tr>
                        <th scope="col">Cliente</th>
                        <th scope="col">Pedido</th>
                        <th scope="col">Data</th>
                        <th scope="col">Total</th>
                        <th scope="col">Pago</th>
                        <th scope="col">Restante</th>
                        <th scope="col">Ação</th>
                    </tr>
                </thead>
                <tbody>${rows.join("")}</tbody>
            </table>` : "<p class=\"empty\">Nenhuma dívida em aberto.</p>";
    }

    const debtOrders = getDebtOrders();
    renderSummary(debtOrders);
    renderTable(debtOrders);
});
