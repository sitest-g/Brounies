/* Configurações e constantes globais do sistema. */

window.Brownie = window.Brownie || {};

window.Brownie.config = Object.freeze({
    STORAGE_KEY: "brownie_system_v1",
    BACKUP_STORAGE_KEY: "brownie_system_v1_backup",
    LOW_STOCK_THRESHOLD: 3,
    MAX_PRICE_CENTS: 1000000,
    MAX_CUSTOMER_NAME_LENGTH: 100,
    MAX_BACKUP_FILE_BYTES: 5 * 1024 * 1024,
    PRODUCTS: Object.freeze([
        Object.freeze({ code: "B", name: "Brownie tradicional", price: 700 }),
        Object.freeze({ code: "BB", name: "Brownie brigadeiro", price: 900 }),
        Object.freeze({ code: "BN", name: "Brownie ninho", price: 900 }),
        Object.freeze({ code: "BC", name: "Brownie Casadinho", price: 900 }),
        Object.freeze({ code: "BM", name: "Brownie de maracujá", price: 900 }),
        Object.freeze({ code: "BMB", name: "Brownie de maracujá com recheio de brigadeiro", price: 1000 }),
        Object.freeze({ code: "BMN", name: "Brownie de maracujá com recheio de ninho", price: 1000 }),
        Object.freeze({ code: "BMC", name: "Brownie de maracujá com recheio de casadinho", price: 1000 })
    ])
});
