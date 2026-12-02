/* Pedidos: busca, filtro, detalhes, cancelamento e exclusão. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui } = window.Brownie;
    const { formatMoney, formatDate, escapeHtml } = format;

    const searchInput = document.getElementById("search-orders");
    const statusFilter = document.getElementById("filter-status");
    const resultCount = document.getElementById("result-count");
    const ordersTable = document.getElementById("orders-table");
    const bulkDeleteButton = document.getElementById("delete-completed-orders");
    const orderDialog = document.getElementById("order-dialog");
    const dialogTitle = document.getElementById("order-dialog-title");
    const orderDetails = document.getElementById("order-details");
    let openedOrderId = null;

    const getCompletedOrders = () => store.state.orders.filter(store.isOrderCompleted);

    /* ---------- Lista ---------- */

    function filterOrders() {
        const searchTerm = searchInput.value.toLowerCase().trim().replace(/^#/, "");
        const selectedStatus = statusFilter.value;

        return store.state.orders.filter((order) => {
            const matchesSearch = !searchTerm
                || String(order.id).includes(searchTerm)
                || order.customer.toLowerCase().includes(searchTerm);
            const matchesStatus = selectedStatus === "all" || selectedStatus === store.getStatusKey(order);
            return matchesSearch && matchesStatus;
        });
    }

    function renderOrderRow(order) {
        const customer = escapeHtml(order.customer);
        const deleteButton = store.isOrderCompleted(order)
            ? `<button type="button" class="btn btn-danger btn-small" data-action="delete" data-id="${order.id}" aria-label="Excluir pedido #${order.id} de ${customer}">Excluir</button>`
            : "";

        return `
            <tr>
                <th scope="row">#${order.id}</th>
                <td>${customer}</td>
                <td><time datetime="${escapeHtml(order.createdAt)}">${formatDate(order.createdAt)}</time></td>
                <td class="num">${formatMoney(store.getOrderTotal(order))}</td>
                <td class="num">${formatMoney(store.getRemainingAmount(order))}</td>
                <td>${ui.renderStatusBadge(order)}</td>
                <td>
                    <button type="button" class="btn btn-secondary btn-small" data-action="details" data-id="${order.id}" aria-label="Ver detalhes do pedido #${order.id} de ${customer}">Detalhes</button>
                    ${deleteButton}
                </td>
            </tr>`;
    }

    function updateBulkDeleteButton() {
        const completedCount = getCompletedOrders().length;
        bulkDeleteButton.textContent = `Excluir concluídos (${completedCount})`;
        bulkDeleteButton.disabled = completedCount === 0;
    }

    function renderOrders() {
        const orders = filterOrders();
        resultCount.textContent = orders.length === 1 ? "1 pedido encontrado." : `${orders.length} pedidos encontrados.`;

        ordersTable.innerHTML = orders.length ? `
            <table>
                <caption class="visually-hidden">Lista de pedidos</caption>
                <thead>
                    <tr>
                        <th scope="col">Nº</th>
                        <th scope="col">Cliente</th>
                        <th scope="col">Data</th>
                        <th scope="col">Total</th>
                        <th scope="col">Restante</th>
                        <th scope="col">Situação</th>
                        <th scope="col">Ações</th>
                    </tr>
                </thead>
                <tbody>${orders.map(renderOrderRow).join("")}</tbody>
            </table>` : "<p class=\"empty\">Nenhum pedido encontrado.</p>";

        updateBulkDeleteButton();
    }

    /* ---------- Detalhes (diálogo) ---------- */

    function renderItemsTable(order) {
        const rows = order.items.map((item) => `
            <tr>
                <th scope="row">${escapeHtml(store.findProduct(item.code)?.name || item.code)}</th>
                <td>${item.qty}</td>
                <td class="num">${formatMoney(item.unitPrice)}</td>
                <td class="num">${formatMoney(item.qty * item.unitPrice)}</td>
            </tr>`).join("");

        return `
            <div class="table-wrap" tabindex="0" role="region" aria-label="Produtos do pedido">
                <table>
                    <caption class="visually-hidden">Produtos do pedido #${order.id}</caption>
                    <thead>
                        <tr>
                            <th scope="col">Produto</th>
                            <th scope="col">Qtd.</th>
                            <th scope="col">Preço unit.</th>
                            <th scope="col">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }

    function renderPaymentsTable(order) {
        const rows = order.payments.map((payment) => `
            <tr>
                <th scope="row"><time datetime="${escapeHtml(payment.date)}">${formatDate(payment.date)}</time></th>
                <td class="num">${formatMoney(payment.amount)}</td>
                <td>${escapeHtml(payment.note || "Pagamento")}</td>
            </tr>`).join("");

        return `
            <div class="table-wrap" tabindex="0" role="region" aria-label="Pagamentos do pedido">
                <table>
                    <caption class="visually-hidden">Pagamentos do pedido #${order.id}</caption>
                    <thead>
                        <tr>
                            <th scope="col">Data</th>
                            <th scope="col">Valor</th>
                            <th scope="col">Descrição</th>
                        </tr>
                    </thead>
                    <tbody>${rows || "<tr><td colspan=\"3\">Nenhum pagamento registrado.</td></tr>"}</tbody>
                </table>
            </div>`;
    }

    function renderAddItemsForm() {
        const options = store.state.products.map((product) => {
            const stock = store.state.stock[product.code] || 0;
            return `<option value="${escapeHtml(product.code)}">${escapeHtml(product.name)} — ${formatMoney(product.price)} (${stock} em estoque)</option>`;
        });

        return `
            <h3 id="add-items-title">Adicionar produtos</h3>
            <form id="add-items-form" class="order-form" aria-labelledby="add-items-title">
                <div class="field">
                    <label for="add-code">Produto</label>
                    <select id="add-code" name="code" required>${options.join("")}</select>
                </div>
                <div class="field">
                    <label for="add-qty">Quantidade</label>
                    <input id="add-qty" type="number" name="qty" min="1" step="1" value="1" required>
                </div>
                <p class="field-error" id="add-error" role="alert" hidden></p>
                <button class="btn btn-primary" type="submit">Adicionar ao pedido</button>
            </form>`;
    }

    function renderRefundNote(order) {
        if (!order.cancelled || store.getPaidAmount(order) === 0) return "";
        return `<p class="notice info" role="note">Este pedido foi cancelado, mas ${formatMoney(store.getPaidAmount(order))} já tinham sido recebidos. O sistema não devolve dinheiro: combine o reembolso diretamente com o cliente.</p>`;
    }

    function renderOrderActions(order) {
        const cancelButton = order.cancelled ? "" : `<button type="button" class="btn btn-secondary" data-action="cancel" data-id="${order.id}">Cancelar pedido</button>`;
        const deleteArea = store.isOrderCompleted(order)
            ? `<button type="button" class="btn btn-danger" data-action="delete" data-id="${order.id}">Excluir pedido</button>`
            : "<p class=\"help\">Pedidos com pagamento pendente não podem ser excluídos. Registre o pagamento ou cancele o pedido.</p>";

        return `<div class="actions">${cancelButton}${deleteArea}</div>`;
    }

    function openDetails(orderId) {
        const order = store.findOrder(orderId);
        if (!order) return;

        openedOrderId = order.id;
        dialogTitle.textContent = `Detalhes do pedido #${order.id}`;
        orderDetails.innerHTML = `
            <dl class="kv">
                <dt>Cliente</dt><dd>${escapeHtml(order.customer)}</dd>
                <dt>Data</dt><dd>${formatDate(order.createdAt)}</dd>
                <dt>Situação</dt><dd>${ui.renderStatusBadge(order)}</dd>
            </dl>
            ${renderRefundNote(order)}
            <h3>Produtos</h3>
            ${renderItemsTable(order)}
            <h3>Pagamentos</h3>
            ${renderPaymentsTable(order)}
            <dl class="kv order-summary">
                <dt>Total</dt><dd>${formatMoney(store.getOrderTotal(order))}</dd>
                <dt>Pago</dt><dd>${formatMoney(store.getPaidAmount(order))}</dd>
                <dt>Restante</dt><dd>${formatMoney(store.getRemainingAmount(order))}</dd>
            </dl>
            ${order.cancelled ? "" : renderAddItemsForm()}
            ${renderOrderActions(order)}`;

        if (!orderDialog.open) orderDialog.showModal();
    }

    /* ---------- Ações ---------- */

    async function deleteOneOrder(orderId) {
        const order = store.findOrder(orderId);
        if (!order || !store.isOrderCompleted(order)) return;

        const confirmed = await ui.confirmDialog({
            title: `Excluir o pedido #${order.id}?`,
            message: `<p>O pedido de <strong>${escapeHtml(order.customer)}</strong> (${formatMoney(store.getOrderTotal(order))}) será apagado para sempre, junto com o nome do cliente e o histórico de pagamentos.</p><p>O estoque <strong>não</strong> será alterado. Esta ação não pode ser desfeita.</p>`,
            confirmLabel: "Excluir pedido",
            isDanger: true
        });
        if (!confirmed) return;

        try {
            store.deleteOrder(orderId);
            if (orderDialog.open) orderDialog.close();
            ui.notify(`Pedido #${orderId} excluído.`);
            renderOrders();
        } catch (error) {
            ui.notify(error.message, "error");
        }
    }

    async function cancelOneOrder(orderId) {
        const order = store.findOrder(orderId);
        if (!order || order.cancelled) return;

        const paidAmount = store.getPaidAmount(order);
        const refundWarning = paidAmount > 0
            ? `<p>Já foram recebidos <strong>${formatMoney(paidAmount)}</strong>. O sistema não faz reembolsos; combine a devolução com o cliente.</p>`
            : "";

        const confirmed = await ui.confirmDialog({
            title: `Cancelar o pedido #${order.id}?`,
            message: `<p>Os produtos do pedido voltam ao estoque e o pedido deixa de contar como venda. Não é possível reativá-lo depois.</p>${refundWarning}`,
            confirmLabel: "Cancelar pedido",
            cancelLabel: "Manter pedido",
            isDanger: true
        });
        if (!confirmed) return;

        try {
            store.cancelOrder(orderId);
            ui.notify(`Pedido #${orderId} cancelado e estoque atualizado.`);
            openDetails(orderId);
            renderOrders();
        } catch (error) {
            ui.notify(error.message, "error");
        }
    }

    async function deleteAllCompletedOrders() {
        const completedOrders = getCompletedOrders();
        if (!completedOrders.length) return;

        const cancelledCount = completedOrders.filter((order) => order.cancelled).length;
        const confirmed = await ui.confirmDialog({
            title: `Excluir ${completedOrders.length} pedido(s) concluído(s)?`,
            message: `<ul><li>Cancelados: ${cancelledCount}</li><li>Pagos: ${completedOrders.length - cancelledCount}</li></ul><p>Pedidos pendentes serão mantidos. O estoque não será alterado. Esta ação não pode ser desfeita; se precisar do histórico, exporte um backup antes em <a href="dados.html">Dados e privacidade</a>.</p>`,
            confirmLabel: "Excluir pedidos",
            isDanger: true
        });
        if (!confirmed) return;

        try {
            ui.notify(`${store.deleteCompletedOrders()} pedido(s) excluído(s).`);
            renderOrders();
        } catch (error) {
            ui.notify(error.message, "error");
        }
    }

    function handleAddItemsSubmit(event) {
        if (event.target.id !== "add-items-form") return;
        event.preventDefault();

        const errorMessage = document.getElementById("add-error");
        errorMessage.hidden = true;

        try {
            const { code, qty } = event.target.elements;
            store.addItemsToOrder(openedOrderId, [{ code: code.value, qty: Number(qty.value) }]);
            ui.notify("Produto adicionado ao pedido.");
            openDetails(openedOrderId);
            renderOrders();
            document.getElementById("add-code")?.focus();
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.hidden = false;
        }
    }

    function handleActionClick(event) {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const orderId = Number(button.dataset.id);
        const actions = { details: openDetails, delete: deleteOneOrder, cancel: cancelOneOrder };
        actions[button.dataset.action]?.(orderId);
    }

    ordersTable.addEventListener("click", handleActionClick);
    orderDetails.addEventListener("click", handleActionClick);
    orderDetails.addEventListener("submit", handleAddItemsSubmit);

    orderDialog.addEventListener("click", (event) => {
        if (event.target === orderDialog || event.target.closest("[data-close]")) orderDialog.close();
    });
    orderDialog.addEventListener("close", () => { openedOrderId = null; });

    bulkDeleteButton.addEventListener("click", deleteAllCompletedOrders);
    document.getElementById("search-form").addEventListener("submit", (event) => event.preventDefault());
    searchInput.addEventListener("input", renderOrders);
    statusFilter.addEventListener("change", renderOrders);

    renderOrders();
});
