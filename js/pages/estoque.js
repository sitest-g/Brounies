/* Estoque: tabela atual e movimentações (adicionar, retirar, corrigir). */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui, config } = window.Brownie;
    const { formatMoney, escapeHtml } = format;

    const stockTable = document.getElementById("stock-table");
    const productSelect = document.getElementById("stock-product");
    const modeSelect = document.getElementById("stock-mode");
    const quantityInput = document.getElementById("stock-qty");
    const errorBox = document.getElementById("stock-error");

    function renderStockTable() {
        const rows = config.PRODUCTS.map((product) => {
            const quantity = store.state.stock[product.code] || 0;
            const badge = ui.renderStockBadge(quantity, config.LOW_STOCK_THRESHOLD, "Baixo");
            return `
                <tr>
                    <th scope="row">${escapeHtml(product.name)}</th>
                    <td>${escapeHtml(product.code)}</td>
                    <td class="num">${formatMoney(store.findProduct(product.code).price)}</td>
                    <td class="stock-number num">${quantity} un.${badge}</td>
                </tr>`;
        });

        stockTable.innerHTML = `
            <table>
                <caption class="visually-hidden">Estoque atual por produto</caption>
                <thead>
                    <tr>
                        <th scope="col">Produto</th>
                        <th scope="col">Código</th>
                        <th scope="col">Preço</th>
                        <th scope="col">Disponível</th>
                    </tr>
                </thead>
                <tbody>${rows.join("")}</tbody>
            </table>`;
    }

    function fillProductOptions() {
        productSelect.innerHTML = config.PRODUCTS
            .map((product) => `<option value="${escapeHtml(product.code)}">${escapeHtml(product.code)} · ${escapeHtml(product.name)}</option>`)
            .join("");
    }

    function showError(message) {
        quantityInput.setAttribute("aria-invalid", "true");
        errorBox.textContent = message;
        errorBox.hidden = false;
        quantityInput.focus();
    }

    function handleSubmit(event) {
        event.preventDefault();
        errorBox.hidden = true;
        quantityInput.removeAttribute("aria-invalid");

        try {
            const quantity = quantityInput.value.trim() === "" ? NaN : Number(quantityInput.value);
            const code = productSelect.value;
            const newQuantity = store.changeStock(code, quantity, modeSelect.value);

            ui.notify(`Estoque de ${store.findProduct(code).name} agora é ${newQuantity} un.`);
            event.target.reset();
            renderStockTable();
            quantityInput.focus();
        } catch (error) {
            showError(error.message);
        }
    }

    document.getElementById("stock-form").addEventListener("submit", handleSubmit);
    fillProductOptions();
    renderStockTable();
});
