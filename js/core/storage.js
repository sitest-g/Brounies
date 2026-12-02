/* Acesso ao localStorage com tratamento de falhas (modo privativo, bloqueio, cota). */

(() => {
    "use strict";

    let available = true;

    function readItem(key) {
        try {
            return localStorage.getItem(key);
        } catch {
            available = false;
            return null;
        }
    }

    function writeItem(key, value) {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch {
            available = false;
            return false;
        }
    }

    function removeItem(key) {
        try {
            localStorage.removeItem(key);
        } catch {
            available = false;
        }
    }

    window.Brownie.storage = {
        readItem,
        writeItem,
        removeItem,
        isAvailable: () => available
    };
})();
