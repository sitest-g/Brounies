/* Registrar pagamento: seleção do pedido, cálculo do saldo e lista de pendências. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui } = window.Brownie;
    const { formatMoney, escapeHtml, parseToCents } = format;

    const orderSelect = document.getElementById("payment-order");
    const amountInput = document.getElementById("payment-amount");
    const errorBox = document.getElementById("payment-error");
    const payAllButton = document.getElementById("pay-all");
    const submitButton = document.getElementById("payment-submit");

    const getPendingOrders = () => store.state.orders.filter((order) => !order.cancelled && store.getRemainingAmount(order) > 0);

    function renderOrderOptions(preferredId) {
        const selectedId = preferredId ?? orderSelect.value;
        const pendingOrders = getPendingOrders();

        orderSelect.innerHTML = pendingOrders.length
            ? pendingOrders.map((order) => `<option value="${order.id}">#${order.id} · ${escapeHtml(order.customer)} · saldo ${formatMoney(store.getRemainingAmount(order))}</option>`).join("")
            : "<option value=\"\">Nenhum pedido pendente</option>";

        if (pendingOrders.some((order) => String(order.id) === String(selectedId))) orderSelect.value = selectedId;

        const hasPending = pendingOrders.length > 0;
        [orderSelect, amountInput, payAllButton, submitButton].forEach((control) => { control.disabled = !hasPending; });
        renderOrderSummary();
    }

    function renderOrderSummary() {
        const order = store.findOrder(Number(orderSelect.value));
        const typedCents = parseToCents(amountInput.value || 0);
        const dash = "—";

        document.getElementById("payment-total").textContent = order ? formatMoney(store.getOrderTotal(order)) : dash;
        document.getElementById("payment-paid").textContent = order ? formatMoney(store.getPaidAmount(order)) : dash;
        document.getElementById("payment-remaining").textContent = order ? formatMoney(store.getRemainingAmount(order)) : dash;
        document.getElementById("payment-after").textContent = order && Number.isFinite(typedCents)
            ? formatMoney(Math.max(0, store.getRemainingAmount(order) - typedCents))
            : dash;
        amountInput.max = order ? (store.getRemainingAmount(order) / 100).toFixed(2) : "";
    }

    function renderPendingTable() {
        const pendingOrders = getPendingOrders();
        const rows = pendingOrders.map((order) => `
            <tr>
                <th scope="row">#${order.id}</th>
                <td>${escapeHtml(order.customer)}</td>
                <td class="num">${formatMoney(store.getOrderTotal(order))}</td>
                <td class="num">${formatMoney(store.getPaidAmount(order))}</td>
                <td class="num"><strong>${formatMoney(store.getRemainingAmount(order))}</strong></td>
            </tr>`);

        document.getElementById("pending-payments").innerHTML = pendingOrders.length ? `
            <table>
                <caption class="visually-hidden">Pedidos com saldo pendente</caption>
                <thead>
                    <tr>
                        <th scope="col">Pedido</th>
                        <th scope="col">Cliente</th>
                        <th scope="col">Total</th>
                        <th scope="col">Pago</th>
                        <th scope="col">Restante</th>
                    </tr>
                </thead>
                <tbody>${rows.join("")}</tbody>
            </table>` : "<p class=\"empty\">Não há pagamentos pendentes.</p>";
    }

    function showError(message) {
        amountInput.setAttribute("aria-invalid", "true");
        errorBox.textContent = message;
        errorBox.hidden = false;
        amountInput.focus();
    }

    function handleSubmit(event) {
        event.preventDefault();
        errorBox.hidden = true;
        amountInput.removeAttribute("aria-invalid");

        try {
            const orderId = Number(orderSelect.value);
            const order = store.registerPayment(orderId, parseToCents(amountInput.value));
            const remaining = store.getRemainingAmount(order);

            ui.notify(remaining === 0 ? `Pedido #${orderId} quitado.` : `Pagamento registrado. Saldo restante: ${formatMoney(remaining)}.`);
            amountInput.value = "";
            renderOrderOptions();
            renderPendingTable();
            amountInput.focus();
        } catch (error) {
            showError(error.message);
        }
    }

    function fillRemainingBalance() {
        const order = store.findOrder(Number(orderSelect.value));
        if (!order) return;

        amountInput.value = (store.getRemainingAmount(order) / 100).toFixed(2);
        renderOrderSummary();
        amountInput.focus();
    }

    orderSelect.addEventListener("change", () => { errorBox.hidden = true; renderOrderSummary(); });
    amountInput.addEventListener("input", renderOrderSummary);
    payAllButton.addEventListener("click", fillRemainingBalance);
    document.getElementById("payment-form").addEventListener("submit", handleSubmit);

    renderOrderOptions(new URLSearchParams(location.search).get("pedido"));
    renderPendingTable();
});
