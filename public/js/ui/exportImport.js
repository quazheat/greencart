import { apiCreateProduct, apiListProducts } from '../api.js';
import { showAlert } from './alerts.js';
import { renderProductsTable } from './table.js';
import { updateStats } from './stats.js';

// === Export / Import Handlers ===
export function attachExportImportHandlers() {
  const exportBtn = document.getElementById('exportBtn');
  const exportJSONBtn = document.getElementById('exportJSONBtn');
  const importJSONBtn = document.getElementById('importJSONBtn');
  const importFile = document.getElementById('importFile');

  if (exportBtn)
    exportBtn.addEventListener('click', exportCSV);
  if (exportJSONBtn)
    exportJSONBtn.addEventListener('click', exportJSON);
  if (importJSONBtn)
    importJSONBtn.addEventListener('click', () => importFile?.click());
  if (importFile)
    importFile.addEventListener('change', handleImportJSON);
}

// === EXPORT CSV ===
function exportCSV() {
  const API_BASE = '/greencart/public/api';
  window.location.href = API_BASE + '/export_csv';
  showAlert('Export CSV lancé...', 'info');
}

// === EXPORT JSON ===
async function exportJSON() {
  try {
    const res = await apiListProducts(1, 10000, '');
    const content = JSON.stringify(res.items || [], null, 2);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `greencart_products_${new Date().toISOString().slice(0, 19)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showAlert('Export JSON terminé ✅', 'success');
  } catch (err) {
    console.error(err);
    showAlert('Erreur lors de l’export JSON', 'danger');
  }
}

// === IMPORT JSON ===
function handleImportJSON(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const products = JSON.parse(event.target.result);
      if (!Array.isArray(products)) {
        throw new Error('Le fichier JSON doit contenir un tableau de produits');
      }

      let success = 0;
      let fail = 0;
      for (const p of products) {
        try {
          await apiCreateProduct({
            name: p.name,
            quantity: p.quantity,
            price: p.price,
            category: p.category || 'Autre'
          });
          success++;
        } catch (err) {
          fail++;
        }
      }

      showAlert(`Import terminé: ${success} ajoutés, ${fail} erreurs`, 'info');
      await renderProductsTable({ useCache: false });
      await updateStats();
    } catch (err) {
      showAlert('Erreur d’import: ' + err.message, 'danger');
    }
    e.target.value = '';
  };

  reader.readAsText(file);
}
