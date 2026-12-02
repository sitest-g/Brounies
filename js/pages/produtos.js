/* Produtos e preços: cartões com formulário de preço por produto. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, format, ui } = window.Brownie;
    const { formatMoney, escapeHtml, parseToCents } = format;

    const productList = document.getElementById("product-cards");

    function renderProductCard(product) {
        const code = escapeHtml(product.code);
        const name = escapeHtml(product.name);

        return `
            <li>
                <article class="card product-card" aria-labelledby="product-name-${code}">
                    <span class="product-code"><span class="visually-hidden">Código </span>${code}</span>
                    <h2 class="product-name" id="product-name-${code}">${name}</h2>
                    <p class="product-price"><span class="visually-hidden">Preço atual: </span>${formatMoney(product.price)}</p>
                    <form class="price-edit-form" data-code="${code}" novalidate>
                        <div class="field">
                            <label for="price-${code}">Novo preço de ${name} (R$)</label>
                            <input id="price-${code}" name="price" type="number" inputmode="decimal" min="0.01" step="0.01"
                                value="${(product.price / 100).toFixed(2)}" aria-describedby="price-error-${code}" required>
                            <p class="field-error" id="price-error-${code}" role="alert"></p>
                        </div>
                        <button class="btn btn-primary" type="submit">Salvar preço</button>
                    </form>
                </article>
            </li>`;
    }

    function renderProducts(focusCode) {
        productList.innerHTML = store.state.products.map(renderProductCard).join("");
        if (focusCode) productList.querySelector(`#price-${CSS.escape(focusCode)}`)?.focus();
    }

    function handleSubmit(event) {
        const form = event.target.closest(".price-edit-form");
        if (!form) return;
        event.preventDefault();

        const code = form.dataset.code;
        const priceInput = form.elements.price;
        const errorMessage = form.querySelector(".field-error");
        errorMessage.textContent = "";
        priceInput.removeAttribute("aria-invalid");

        try {
            const product = store.updatePrice(code, parseToCents(priceInput.value));
            ui.notify(`Preço de ${product.name} atualizado para ${formatMoney(product.price)}.`);
            renderProducts(code);
        } catch (error) {
            priceInput.setAttribute("aria-invalid", "true");
            errorMessage.textContent = error.message;
            priceInput.focus();
        }
    }

    productList.addEventListener("submit", handleSubmit);
    renderProducts();
});
