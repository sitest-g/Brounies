/* Estado da aplicação e regras de negócio (pedidos, pagamentos, estoque, preços, backup).
   Valores monetários são sempre inteiros em centavos. */

(() => {
    "use strict";

    const { STORAGE_KEY, BACKUP_STORAGE_KEY, PRODUCTS, MAX_PRICE_CENTS, MAX_CUSTOMER_NAME_LENGTH } = window.Brownie.config;
    const { formatMoney } = window.Brownie.format;
    const { readItem, writeItem, removeItem } = window.Brownie.storage;
    const { normalizeState } = window.Brownie.validation;

    let loadFailed = false;
    let state = loadState();

    /* ---------- Persistência ---------- */

    function createInitialState() {
        return {
            products: PRODUCTS.map((product) => ({ ...product })),
            stock: Object.fromEntries(PRODUCTS.map((product) => [product.code, 0])),
            orders: [],
            nextOrder: 1
        };
    }

    function loadState() {
        const rawData = readItem(STORAGE_KEY);
        if (!rawData) return createInitialState();

        try {
            return normalizeState(JSON.parse(rawData));
        } catch (error) {
            console.error("Falha ao ler dados locais", error);
            loadFailed = true;
            writeItem(BACKUP_STORAGE_KEY, rawData); // preserva o original em vez de apagá-lo
            return createInitialState();
        }
    }

    function saveState() {
        if (!writeItem(STORAGE_KEY, JSON.stringify(state)))
            throw Error("Não foi possível salvar os dados neste navegador. Exporte um backup em “Dados e privacidade”.");
    }

    /* ---------- Consultas ---------- */

    const findProduct = (code) => state.products.find((product) => product.code === code);
    const findOrder = (id) => state.orders.find((order) => order.id === Number(id));
    const getOrderTotal = (order) => order.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const getPaidAmount = (order) => order.payments.reduce((sum, payment) => sum + payment.amount, 0);
    const getRemainingAmount = (order) => Math.max(0, getOrderTotal(order) - getPaidAmount(order));

    function getStatusKey(order) {
        if (order.cancelled) return "cancelled";
        return getRemainingAmount(order) === 0 ? "paid" : "pending";
    }

    const isOrderCompleted = (order) => order.cancelled || getRemainingAmount(order) === 0;

    /* ---------- Pedidos ---------- */

    function sumQuantitiesByCode(items) {
        const totals = {};
        items.forEach((item) => { totals[item.code] = (totals[item.code] || 0) + item.qty; });
        return totals;
    }

    function assertStockAvailable(quantitiesByCode) {
        for (const [code, quantity] of Object.entries(quantitiesByCode)) {
            const available = state.stock[code] || 0;
            if (available < quantity)
                throw Error(`Estoque insuficiente para ${findProduct(code).name}. Disponível: ${available}.`);
        }
    }

    function buildOrderLines(items) {
        return items.map((item) => {
            const product = findProduct(item.code);
            if (!product) throw Error("Produto inválido.");
            if (!Number.isInteger(item.qty) || item.qty < 1) throw Error("Quantidade inválida.");
            return { code: item.code, qty: item.qty, unitPrice: product.price };
        });
    }

    function createOrder(customerName, items, initialPaymentCents) {
        const customer = String(customerName).trim();
        if (!customer) throw Error("Informe o nome do comprador.");
        if (customer.length > MAX_CUSTOMER_NAME_LENGTH) throw Error(`O nome pode ter no máximo ${MAX_CUSTOMER_NAME_LENGTH} caracteres.`);
        if (!items.length) throw Error("Adicione pelo menos um produto.");

        const lines = buildOrderLines(items);
        const quantities = sumQuantitiesByCode(lines);
        assertStockAvailable(quantities);

        const orderTotal = lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
        const isPaymentValid = Number.isInteger(initialPaymentCents) && initialPaymentCents >= 0 && initialPaymentCents <= orderTotal;
        if (!isPaymentValid) throw Error("O pagamento inicial deve estar entre R$ 0,00 e o total do pedido.");

        const now = new Date().toISOString();
        const order = {
            id: state.nextOrder++,
            customer,
            items: lines,
            createdAt: now,
            payments: initialPaymentCents ? [{ amount: initialPaymentCents, date: now, note: "Pagamento inicial" }] : [],
            cancelled: false
        };

        for (const [code, quantity] of Object.entries(quantities)) state.stock[code] -= quantity;
        state.orders.unshift(order);
        saveState();
        return order;
    }

    function addItemsToOrder(orderId, items) {
        const order = findOrder(orderId);
        if (!order || order.cancelled) throw Error("Pedido não encontrado ou cancelado.");
        if (!items.length) throw Error("Adicione pelo menos um produto.");

        const lines = buildOrderLines(items);
        assertStockAvailable(sumQuantitiesByCode(lines));

        lines.forEach((line) => {
            state.stock[line.code] -= line.qty;
            order.items.push(line);
        });
        saveState();
        return order;
    }

    function registerPayment(orderId, amountCents) {
        const order = findOrder(orderId);
        if (!order || order.cancelled) throw Error("Pedido não encontrado ou cancelado.");

        const isAmountValid = Number.isInteger(amountCents) && amountCents > 0 && amountCents <= getRemainingAmount(order);
        if (!isAmountValid) throw Error(`Informe um valor entre R$ 0,01 e ${formatMoney(getRemainingAmount(order))} (saldo restante).`);

        order.payments.push({ amount: amountCents, date: new Date().toISOString(), note: "Pagamento registrado" });
        saveState();
        return order;
    }

    function cancelOrder(orderId) {
        const order = findOrder(orderId);
        if (!order || order.cancelled) throw Error("Pedido não encontrado ou já cancelado.");

        order.items.forEach((item) => { state.stock[item.code] = (state.stock[item.code] || 0) + item.qty; });
        order.cancelled = true;
        order.cancelledAt = new Date().toISOString();
        saveState();
        return order;
    }

    function deleteOrder(orderId) {
        const order = findOrder(orderId);
        if (!order) throw Error("Pedido não encontrado.");
        if (!isOrderCompleted(order)) throw Error("Não é possível excluir um pedido com pagamento pendente.");

        state.orders = state.orders.filter((item) => item.id !== order.id); // o estoque não é alterado
        saveState();
        return order;
    }

    function deleteCompletedOrders() {
        const deletedCount = state.orders.filter(isOrderCompleted).length;
        if (!deletedCount) return 0;

        state.orders = state.orders.filter((order) => !isOrderCompleted(order));
        saveState();
        return deletedCount;
    }

    /* ---------- Estoque e preços ---------- */

    function changeStock(code, quantity, mode) {
        if (!findProduct(code)) throw Error("Produto inválido.");
        if (!Number.isInteger(quantity) || quantity < 0) throw Error("Informe uma quantidade inteira, zero ou maior.");

        const current = state.stock[code] || 0;

        if (mode === "add") {
            state.stock[code] = current + quantity;
        } else if (mode === "remove") {
            if (quantity > current) throw Error(`Só há ${current} un. em estoque; a retirada não pode deixar o estoque negativo.`);
            state.stock[code] = current - quantity;
        } else if (mode === "set") {
            state.stock[code] = quantity;
        } else {
            throw Error("Operação inválida.");
        }

        saveState();
        return state.stock[code];
    }

    function updatePrice(code, priceCents) {
        const product = findProduct(code);
        if (!product) throw Error("Produto não encontrado.");
        if (!Number.isInteger(priceCents) || priceCents <= 0 || priceCents >= MAX_PRICE_CENTS)
            throw Error("Informe um preço maior que zero e menor que R$ 10.000,00.");

        product.price = priceCents;
        saveState();
        return product;
    }

    /* ---------- Backup, importação e limpeza ---------- */

    function exportData() {
        return JSON.stringify({ app: "brownie", version: 1, exportedAt: new Date().toISOString(), ...state }, null, 4);
    }

    function importData(jsonText) {
        let parsed;
        try {
            parsed = JSON.parse(jsonText);
        } catch {
            throw Error("O arquivo não é um JSON válido.");
        }
        state = normalizeState(parsed);
        saveState();
    }

    function resetAll() {
        removeItem(STORAGE_KEY);
        removeItem(BACKUP_STORAGE_KEY);
        state = createInitialState();
    }

    window.Brownie.store = {
        get state() { return state; },
        get loadFailed() { return loadFailed; },
        findProduct, findOrder, getOrderTotal, getPaidAmount, getRemainingAmount, getStatusKey, isOrderCompleted,
        createOrder, addItemsToOrder, registerPayment, cancelOrder, deleteOrder, deleteCompletedOrders,
        changeStock, updatePrice,
        exportData, importData, resetAll
    };
})();
