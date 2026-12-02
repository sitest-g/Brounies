/* Funções puras de formatação e conversão de valores. */

(() => {
    "use strict";

    const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };

    /** Formata centavos como moeda brasileira. */
    function formatMoney(cents) {
        return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
            .format((Number(cents) || 0) / 100);
    }

    /** Escapa texto para uso seguro dentro de HTML. */
    function escapeHtml(text) {
        return String(text ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
    }

    /** Converte um valor em reais (texto ou número) para centavos inteiros. */
    function parseToCents(reais) {
        const number = Number(String(reais).replace(",", "."));
        return Number.isFinite(number) ? Math.round(number * 100) : NaN;
    }

    /** Formata uma data ISO no padrão curto do Brasil. */
    function formatDate(isoDate) {
        return new Date(isoDate).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    }

    window.Brownie.format = { formatMoney, escapeHtml, parseToCents, formatDate };
})();
