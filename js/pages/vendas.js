/* Registrar venda: linhas de produtos, cálculo do resumo e envio do pedido. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui } = window.Brownie;
    const { formatMoney, escapeHtml, parseToCents } = format;

    const saleForm = document.getElementById("sale-form");
    const linesContainer = document.getElementById("sale-lines");
    const errorBox = document.getElementById("sale-error");
    const customerInput = document.getElementById("customer");
    const paymentInput = document.getElementById("initial-payment");
    const paymentError = document.getElementById("pay-error");
    let lineCounter = 0;

    const getLineElements = () => [...linesContainer.querySelectorAll(".product-line")];

    /* ---------- Linhas de produto ---------- */

    function createLineElement(lineNumber) {
        const line = document.createElement("div");
        line.className = "product-line";
        line.setAttribute("role", "group");
        line.innerHTML = `
            <div class="field">
                <label for="line-product-${lineNumber}">Produto</label>
                <select id="line-product-${lineNumber}" class="line-product" aria-describedby="line-stock-${lineNumber}">
                    ${store.state.products.map((product) => `<option value="${escapeHtml(product.code)}">${escapeHtml(product.code)} · ${escapeHtml(product.name)}</option>`).join("")}
                </select>
                <p class="help" id="line-stock-${lineNumber}"></p>
            </div>
            <div class="field">
                <label for="line-qty-${lineNumber}">Quantidade</label>
                <input id="line-qty-${lineNumber}" class="line-qty" type="number" inputmode="numeric" min="1" step="1" value="1" required>
            </div>
            <div class="field">
                <label for="line-price-${lineNumber}">Preço unitário</label>
                <output id="line-price-${lineNumber}" class="out line-price"></output>
            </div>
            <div class="field">
                <label for="line-subtotal-${lineNumber}">Subtotal</label>
                <output id="line-subtotal-${lineNumber}" class="out line-subtotal"></output>
            </div>
            <button type="button" class="btn btn-danger btn-small remove-line"><span aria-hidden="true">×</span></button>`;
        return line;
    }

    function addLine() {
        const line = createLineElement(++lineCounter);
        linesContainer.append(line);

        line.querySelectorAll("select, input").forEach((control) => control.addEventListener("input", refreshSummary));
        line.querySelector(".remove-line").addEventListener("click", () => {
            line.remove();
            refreshSummary();
            linesContainer.querySelector(".product-line:last-child .line-product")?.focus();
            ui.notify("Produto removido do pedido.");
        });
        refreshSummary();
    }

    function readLines() {
        return getLineElements().map((line) => ({
            code: line.querySelector(".line-product").value,
            qty: Number(line.querySelector(".line-qty").value)
        }));
    }

    /* ---------- Cálculo e exibição ---------- */

    /** Atualiza cada linha e devolve o subtotal do pedido em centavos. */
    function refreshLines() {
        const reservedByCode = {}; // estoque já usado por linhas anteriores do mesmo produto
        let orderSubtotal = 0;
        const lines = getLineElements();

        lines.forEach((line, index) => {
            line.setAttribute("aria-label", `Produto ${index + 1}`);
            const removeButton = line.querySelector(".remove-line");
            removeButton.setAttribute("aria-label", `Remover produto ${index + 1}`);
            removeButton.disabled = lines.length === 1;

            const code = line.querySelector(".line-product").value;
            const quantityInput = line.querySelector(".line-qty");
            const product = store.findProduct(code);
            const quantity = Math.max(0, Math.floor(Number(quantityInput.value)) || 0);
            const stock = store.state.stock[code] || 0;
            reservedByCode[code] = (reservedByCode[code] || 0) + quantity;

            const subtotal = product.price * quantity;
            orderSubtotal += subtotal;
            line.querySelector(".line-price").textContent = formatMoney(product.price);
            line.querySelector(".line-subtotal").textContent = formatMoney(subtotal);

            const exceedsStock = reservedByCode[code] > stock;
            quantityInput.setAttribute("aria-invalid", String(exceedsStock || quantity < 1));
            const help = line.querySelector(".help");
            help.textContent = exceedsStock
                ? `Estoque insuficiente: disponível ${stock} un. no total.`
                : `Disponível em estoque: ${stock} un.`;
            help.classList.toggle("field-error", exceedsStock);
        });

        return orderSubtotal;
    }

    function refreshPayment(orderSubtotal) {
        const paidCents = parseToCents(paymentInput.value || 0);
        const isInvalid = !Number.isFinite(paidCents) || paidCents < 0 || paidCents > orderSubtotal;

        paymentInput.setAttribute("aria-invalid", String(isInvalid));
        paymentInput.max = (orderSubtotal / 100).toFixed(2);
        paymentError.textContent = isInvalid ? `O valor pago deve estar entre R$ 0,00 e ${formatMoney(orderSubtotal)}.` : "";

        const effectivePaid = isInvalid ? 0 : paidCents;
        document.getElementById("sale-total").textContent = formatMoney(orderSubtotal);
        document.getElementById("sale-paid").textContent = formatMoney(effectivePaid);
        document.getElementById("sale-remaining").textContent = formatMoney(Math.max(0, orderSubtotal - effectivePaid));
    }

    function refreshSummary() {
        const orderSubtotal = refreshLines();
        refreshPayment(orderSubtotal);
        return orderSubtotal;
    }

    /* ---------- Envio e reinício ---------- */

    function showFormError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
        errorBox.focus();
    }

    function resetLines() {
        linesContainer.innerHTML = "";
        lineCounter = 0;
        errorBox.hidden = true;
        addLine();
    }

    function handleSubmit(event) {
        event.preventDefault();
        errorBox.hidden = true;

        try {
            const order = store.createOrder(customerInput.value, readLines(), parseToCents(paymentInput.value || 0));
            ui.notify(`Pedido #${order.id} registrado com sucesso.`);
            saleForm.reset();
            resetLines();
            customerInput.focus();
        } catch (error) {
            showFormError(error.message);
        }
    }

    document.getElementById("add-line").addEventListener("click", () => {
        addLine();
        linesContainer.querySelector(".product-line:last-child .line-product").focus();
    });

    document.getElementById("pay-all").addEventListener("click", () => {
        paymentInput.value = (refreshSummary() / 100).toFixed(2);
        refreshSummary();
        paymentInput.focus();
    });

    paymentInput.addEventListener("input", refreshSummary);
    saleForm.addEventListener("submit", handleSubmit);
    saleForm.addEventListener("reset", () => setTimeout(() => { resetLines(); refreshSummary(); }, 0));

    resetLines();
});
