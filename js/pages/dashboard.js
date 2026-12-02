/* Visão geral: indicadores, pedidos recentes e resumo do estoque. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui, config } = window.Brownie;
    const { formatMoney, escapeHtml } = format;

    const RECENT_ORDERS_LIMIT = 6;

    function calculateIndicators() {
        const activeOrders = store.state.orders.filter((order) => !order.cancelled);
        const pendingOrders = activeOrders.filter((order) => store.getRemainingAmount(order) > 0);

        return {
            activeCount: activeOrders.length,
            soldTotal: activeOrders.reduce((sum, order) => sum + store.getOrderTotal(order), 0),
            receivableTotal: pendingOrders.reduce((sum, order) => sum + store.getRemainingAmount(order), 0),
            stockUnits: Object.values(store.state.stock).reduce((sum, quantity) => sum + quantity, 0)
        };
    }

    function renderIndicators() {
        const indicators = calculateIndicators();
        const cards = [
            ["Pedidos ativos", indicators.activeCount, "Pedidos não cancelados", "▤"],
            ["Total vendido", formatMoney(indicators.soldTotal), "Valor bruto dos pedidos ativos", "＄"],
            ["A receber", formatMoney(indicators.receivableTotal), "Saldo em aberto", "◷"],
            ["Estoque disponível", `${indicators.stockUnits} un.`, "Unidades somadas de todos os produtos", "▦"]
        ];

        document.getElementById("stats").innerHTML = cards.map(([label, value, note, icon]) => `
            <article class="card stat-card">
                <span class="stat-icon" aria-hidden="true">${icon}</span>
                <dl>
                    <dt class="stat-label">${label}</dt>
                    <dd class="stat-value">${value}</dd>
                    <dd class="stat-note">${note}</dd>
                </dl>
            </article>`).join("");
    }

    function renderRecentOrders() {
        const recentOrders = store.state.orders.slice(0, RECENT_ORDERS_LIMIT);

        document.getElementById("recent-orders").innerHTML = recentOrders.length ? `
            <table>
                <caption class="visually-hidden">Seis pedidos mais recentes</caption>
                <thead>
                    <tr>
                        <th scope="col">Pedido</th>
                        <th scope="col">Cliente</th>
                        <th scope="col">Total</th>
                        <th scope="col">Situação</th>
                    </tr>
                </thead>
                <tbody>${recentOrders.map((order) => `
                    <tr>
                        <th scope="row">#${order.id}</th>
                        <td>${escapeHtml(order.customer)}</td>
                        <td class="num">${formatMoney(store.getOrderTotal(order))}</td>
                        <td>${ui.renderStatusBadge(order)}</td>
                    </tr>`).join("")}
                </tbody>
            </table>` : "<p class=\"empty\">Nenhuma venda registrada ainda.</p>";
    }

    function renderStockSummary() {
        const rows = config.PRODUCTS.map((product) => {
            const quantity = store.state.stock[product.code] || 0;
            const badge = ui.renderStockBadge(quantity, config.LOW_STOCK_THRESHOLD);
            return `<div class="summary-row"><dt>${escapeHtml(product.name)}${badge}</dt><dd><strong>${quantity} un.</strong></dd></div>`;
        });

        document.getElementById("stock-summary").innerHTML = `<dl class="stock-list">${rows.join("")}</dl>`;
    }

    renderIndicators();
    renderRecentOrders();
    renderStockSummary();
});
