/* Componentes de interface compartilhados: avisos, confirmações, badges e casca da página. */

(() => {
    "use strict";

    const { store, storage, format } = window.Brownie;
    const { escapeHtml } = format;

    const TOAST_SUCCESS_MS = 6000;
    const TOAST_ERROR_MS = 10000;
    const MOBILE_BREAKPOINT = "(max-width:760px)";

    const STATUS_BADGES = {
        cancelled: { label: "Cancelado", icon: "✕", cssClass: "badge-cancelled" },
        paid: { label: "Pago", icon: "✓", cssClass: "badge-paid" },
        pending: { label: "Pendente", icon: "◷", cssClass: "badge-pending" }
    };

    /* ---------- Badges ---------- */

    /** Situação nunca depende só de cor: ícone + texto. */
    function renderStatusBadge(order) {
        const badge = STATUS_BADGES[store.getStatusKey(order)];
        return `<span class="badge ${badge.cssClass}"><span aria-hidden="true">${badge.icon}</span> ${badge.label}</span>`;
    }

    function renderStockBadge(quantity, lowStockThreshold, lowLabel = "Estoque baixo") {
        if (quantity === 0) return ` <span class="badge badge-cancelled"><span aria-hidden="true">!</span> Sem estoque</span>`;
        if (quantity <= lowStockThreshold) return ` <span class="badge badge-pending"><span aria-hidden="true">!</span> ${lowLabel}</span>`;
        return "";
    }

    /* ---------- Avisos temporários ---------- */

    function createToastRegion() {
        if (document.getElementById("toast-region")) return;

        const closeButton = `<button type="button" aria-label="Fechar aviso"><span aria-hidden="true">×</span></button>`;
        const region = document.createElement("div");
        region.className = "toast-region";
        region.id = "toast-region";
        region.innerHTML =
            `<div class="toast" id="toast-status" role="status" aria-live="polite"><span class="toast-text"></span>${closeButton}</div>` +
            `<div class="toast error" id="toast-error" role="alert"><span class="toast-text"></span>${closeButton}</div>`;
        document.body.append(region);

        region.querySelectorAll("button").forEach((button) => {
            button.addEventListener("click", () => button.closest(".toast").classList.remove("show"));
        });
    }

    function notify(message, type = "success") {
        const isError = type === "error";
        const toast = document.getElementById(isError ? "toast-error" : "toast-status");
        if (!toast) return;

        const textElement = toast.querySelector(".toast-text");
        textElement.textContent = "";
        // pequeno atraso garante que leitores de tela anunciem mensagens repetidas
        setTimeout(() => { textElement.textContent = message; }, 30);

        toast.classList.add("show");
        clearTimeout(toast.hideTimer);
        toast.hideTimer = setTimeout(() => toast.classList.remove("show"), isError ? TOAST_ERROR_MS : TOAST_SUCCESS_MS);
    }

    /* ---------- Confirmação acessível (substitui window.confirm) ---------- */

    /** options: { title, message (HTML), confirmLabel, cancelLabel, isDanger, requiredText } */
    function confirmDialog(options) {
        return new Promise((resolve) => {
            const dialog = document.createElement("dialog");
            const dialogId = `confirm-${Math.random().toString(36).slice(2, 8)}`;

            dialog.setAttribute("aria-labelledby", `${dialogId}-title`);
            dialog.setAttribute("aria-describedby", `${dialogId}-message`);
            dialog.setAttribute("role", options.isDanger ? "alertdialog" : "dialog");
            dialog.innerHTML = `
                <form method="dialog" class="dialog-inner">
                    <h2 id="${dialogId}-title">${escapeHtml(options.title)}</h2>
                    <div id="${dialogId}-message">${options.message}</div>
                    ${options.requiredText ? `
                        <div class="field mt-16">
                            <label for="${dialogId}-input">Digite <strong>${escapeHtml(options.requiredText)}</strong> para confirmar</label>
                            <input id="${dialogId}-input" autocomplete="off" autocapitalize="characters" spellcheck="false">
                        </div>` : ""}
                    <div class="actions">
                        <button class="btn btn-secondary" value="cancel" autofocus>${escapeHtml(options.cancelLabel || "Cancelar")}</button>
                        <button class="btn ${options.isDanger ? "btn-danger" : "btn-primary"}" value="ok" ${options.requiredText ? "disabled" : ""}>${escapeHtml(options.confirmLabel || "Confirmar")}</button>
                    </div>
                </form>`;
            document.body.append(dialog);

            const confirmButton = dialog.querySelector("button[value=\"ok\"]");
            const textInput = dialog.querySelector("input");
            if (textInput) {
                textInput.addEventListener("input", () => {
                    confirmButton.disabled = textInput.value.trim().toUpperCase() !== options.requiredText.toUpperCase();
                });
            }

            let confirmed = false;
            dialog.querySelector("form").addEventListener("submit", (event) => {
                confirmed = event.submitter?.value === "ok";
            });
            dialog.addEventListener("close", () => {
                dialog.remove();
                resolve(confirmed);
            });
            dialog.showModal();
        });
    }

    /* ---------- Casca da página ---------- */

    function showTodayLabel() {
        const label = document.getElementById("today-label");
        if (!label) return;

        const now = new Date();
        label.textContent = now.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
        label.setAttribute("datetime", now.toISOString().slice(0, 10));
    }

    function setupMobileMenu() {
        const sidebar = document.getElementById("sidebar");
        const toggleButton = document.getElementById("menu-toggle");
        if (!sidebar || !toggleButton) return;

        const mobileQuery = window.matchMedia(MOBILE_BREAKPOINT);

        function setMenuOpen(isOpen) {
            sidebar.classList.toggle("open", isOpen);
            toggleButton.setAttribute("aria-expanded", String(isOpen));
            toggleButton.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
        }

        toggleButton.addEventListener("click", () => {
            const willOpen = !sidebar.classList.contains("open");
            setMenuOpen(willOpen);
            if (willOpen) sidebar.querySelector("a")?.focus();
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && sidebar.classList.contains("open")) {
                setMenuOpen(false);
                toggleButton.focus();
            }
        });

        document.addEventListener("click", (event) => {
            const isOutside = !sidebar.contains(event.target) && !toggleButton.contains(event.target);
            if (mobileQuery.matches && sidebar.classList.contains("open") && isOutside) setMenuOpen(false);
        });
    }

    function showStorageNotice() {
        const content = document.querySelector(".content");
        if (!content || (storage.isAvailable() && !store.loadFailed)) return;

        const notice = document.createElement("div");
        notice.className = "notice error";
        notice.setAttribute("role", "alert");
        notice.innerHTML = store.loadFailed
            ? "Os dados salvos neste navegador estavam danificados e não puderam ser lidos. Uma cópia foi preservada e o sistema começou vazio. Se você tem um backup, restaure em <a href=\"dados.html\">Dados e privacidade</a>."
            : "Este navegador não permite salvar dados (modo privativo ou armazenamento bloqueado). O que você registrar será perdido ao fechar a página. Faça backups em <a href=\"dados.html\">Dados e privacidade</a>.";
        content.prepend(notice);
    }

    function initializeShell() {
        createToastRegion();
        showTodayLabel();
        setupMobileMenu();
        showStorageNotice();
    }

    document.addEventListener("DOMContentLoaded", initializeShell);

    window.Brownie.ui = { notify, confirmDialog, renderStatusBadge, renderStockBadge };
})();
