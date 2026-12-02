/* Dados e privacidade: resumo, exportação, restauração e limpeza de dados. */

document.addEventListener("DOMContentLoaded", () => {
    const { store, storage, ui, config } = window.Brownie;

    const importFileInput = document.getElementById("import-file");
    const importError = document.getElementById("import-error");

    function renderDataSummary() {
        const uniqueCustomers = new Set(store.state.orders.map((order) => order.customer.trim().toLowerCase()));
        const storageStatus = storage.isAvailable() ? "Disponível" : "Indisponível — nada está sendo salvo";

        document.getElementById("data-summary").innerHTML = `
            <dt>Pedidos guardados</dt><dd>${store.state.orders.length}</dd>
            <dt>Nomes de clientes guardados</dt><dd>${uniqueCustomers.size}</dd>
            <dt>Armazenamento do navegador</dt><dd>${storageStatus}</dd>`;
    }

    function downloadBackup() {
        const blob = new Blob([store.exportData()], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `brownie-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        ui.notify("Backup gerado. Guarde o arquivo em local seguro: ele contém nomes de clientes.");
    }

    function showImportError(message) {
        importError.textContent = message;
        importError.hidden = false;
        importError.focus();
    }

    async function restoreBackup(event) {
        event.preventDefault();
        importError.hidden = true;

        const file = importFileInput.files[0];
        if (!file) return showImportError("Escolha um arquivo de backup (.json).");
        if (file.size > config.MAX_BACKUP_FILE_BYTES) return showImportError("O arquivo é grande demais (limite de 5 MB).");

        const confirmed = await ui.confirmDialog({
            title: "Substituir os dados atuais?",
            message: "<p>Todos os pedidos, estoques e preços atuais serão substituídos pelo conteúdo do arquivo. Considere exportar um backup antes.</p>",
            confirmLabel: "Substituir dados",
            isDanger: true
        });
        if (!confirmed) return;

        try {
            store.importData(await file.text());
            ui.notify("Backup restaurado com sucesso.");
            event.target.reset();
            renderDataSummary();
        } catch (error) {
            showImportError(`Nada foi alterado. ${error.message}`);
        }
    }

    async function eraseAllData() {
        const confirmed = await ui.confirmDialog({
            title: "Apagar todos os dados?",
            message: "<p>Pedidos, nomes de clientes, pagamentos, estoque e preços serão apagados deste navegador. Não há como recuperar sem um backup.</p>",
            confirmLabel: "Apagar tudo",
            isDanger: true,
            requiredText: "APAGAR"
        });
        if (!confirmed) return;

        store.resetAll();
        ui.notify("Todos os dados foram apagados deste navegador.");
        renderDataSummary();
    }

    document.getElementById("export-button").addEventListener("click", downloadBackup);
    document.getElementById("import-form").addEventListener("submit", restoreBackup);
    document.getElementById("reset-button").addEventListener("click", eraseAllData);

    renderDataSummary();
});
