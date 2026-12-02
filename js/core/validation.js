/* Validação e normalização do estado (dados salvos ou importados). */

(() => {
    "use strict";

    const { PRODUCTS, MAX_PRICE_CENTS, MAX_CUSTOMER_NAME_LENGTH } = window.Brownie.config;
    const PRODUCT_CODES = new Set(PRODUCTS.map((product) => product.code));

    const isInteger = Number.isInteger;
    const isValidDate = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));

    function normalizeProducts(savedProducts) {
        const saved = Array.isArray(savedProducts) ? savedProducts : [];

        return PRODUCTS.map((defaults) => {
            const match = saved.find((item) => item && item.code === defaults.code);
            const hasValidPrice = match && isInteger(match.price) && match.price > 0 && match.price < MAX_PRICE_CENTS;
            return { ...defaults, price: hasValidPrice ? match.price : defaults.price };
        });
    }

    function normalizeStock(savedStock) {
        const stock = Object.fromEntries(PRODUCTS.map((product) => [product.code, 0]));

        for (const code of PRODUCT_CODES) {
            const quantity = savedStock?.[code];
            if (quantity === undefined) continue;
            if (!isInteger(quantity) || quantity < 0) throw Error(`Estoque inválido para ${code}.`);
            stock[code] = quantity;
        }

        return stock;
    }

    function normalizeItem(item, orderId) {
        const isValid = item && PRODUCT_CODES.has(item.code)
            && isInteger(item.qty) && item.qty >= 1
            && isInteger(item.unitPrice) && item.unitPrice >= 0;
        if (!isValid) throw Error(`Item inválido no pedido #${orderId}.`);
        return { code: item.code, qty: item.qty, unitPrice: item.unitPrice };
    }

    function normalizePayment(payment, orderId) {
        const isValid = payment && isInteger(payment.amount) && payment.amount > 0 && isValidDate(payment.date);
        if (!isValid) throw Error(`Pagamento inválido no pedido #${orderId}.`);
        return { amount: payment.amount, date: payment.date, note: String(payment.note ?? "").slice(0, 100) };
    }

    function normalizeOrder(order, seenIds) {
        if (!order || !isInteger(order.id) || order.id < 1 || seenIds.has(order.id))
            throw Error("Pedido com número inválido ou repetido.");
        seenIds.add(order.id);

        const customer = typeof order.customer === "string" ? order.customer.trim() : "";
        if (!customer || customer.length > MAX_CUSTOMER_NAME_LENGTH) throw Error(`Cliente inválido no pedido #${order.id}.`);
        if (!Array.isArray(order.items) || !order.items.length) throw Error(`Pedido #${order.id} sem itens.`);
        if (!isValidDate(order.createdAt)) throw Error(`Data inválida no pedido #${order.id}.`);

        const normalized = {
            id: order.id,
            customer,
            items: order.items.map((item) => normalizeItem(item, order.id)),
            createdAt: order.createdAt,
            payments: (Array.isArray(order.payments) ? order.payments : []).map((payment) => normalizePayment(payment, order.id)),
            cancelled: Boolean(order.cancelled)
        };
        if (normalized.cancelled && isValidDate(order.cancelledAt)) normalized.cancelledAt = order.cancelledAt;
        return normalized;
    }

    /** Valida e devolve um estado limpo. Lança erro se os dados forem inválidos. */
    function normalizeState(data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("O arquivo não tem o formato esperado.");
        if (!Array.isArray(data.orders)) throw Error("Lista de pedidos ausente.");

        const seenIds = new Set();
        const orders = data.orders.map((order) => normalizeOrder(order, seenIds));
        const highestId = orders.reduce((highest, order) => Math.max(highest, order.id), 0);
        const nextOrder = isInteger(data.nextOrder) && data.nextOrder > highestId ? data.nextOrder : highestId + 1;

        return {
            products: normalizeProducts(data.products),
            stock: normalizeStock(data.stock),
            orders,
            nextOrder
        };
    }

    window.Brownie.validation = { normalizeState };
})();
