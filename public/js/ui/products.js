import { apiCreateProduct, apiUpdateProduct } from '../api.js';
import { showAlert } from './alerts.js';
import { renderProductsTable } from './table.js';
import { updateStats } from './stats.js';

// === Attach product modal handlers ===
export function attachProductHandlers() {
  const addProductBtn = document.getElementById('addProductBtn');
  const saveProductBtn = document.getElementById('saveProductBtn');

  if (!addProductBtn || !saveProductBtn) return;

  addProductBtn.addEventListener('click', () => {
    document.getElementById('productId').value = '';
    document.getElementById('productName').value = '';
    document.getElementById('productQuantity').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('productCategory').value = '';

    document.getElementById('modalTitle').textContent = 'Enregistrer un nouveau produit';
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal'));
    modal.show();
  });

  saveProductBtn.addEventListener('click', async () => {
    const id = document.getElementById('productId').value || '';
    const name = document.getElementById('productName').value.trim();
    const quantity = Number(document.getElementById('productQuantity').value || 0);
    const price = Number(document.getElementById('productPrice').value || 0);
    const category = document.getElementById('productCategory').value || 'Autre';

    if (!name) return showAlert('Le nom du produit est requis', 'danger');
    if (quantity < 0) return showAlert('La quantité ne peut pas être négative', 'danger');
    if (price < 0) return showAlert('Le prix ne peut pas être négatif', 'danger');

    try {
      if (id) {
        await apiUpdateProduct({ id, name, quantity, price, category });
        showAlert('Produit mis à jour avec succès', 'success');
      } else {
        await apiCreateProduct({ name, quantity, price, category });
        showAlert('Produit ajouté avec succès', 'success');
      }

      const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal'));
      modal.hide();

      await renderProductsTable({ useCache: false });
      await updateStats();
    } catch (err) {
      console.error('Erreur produit:', err);
      showAlert(err.error || 'Erreur lors de l’enregistrement', 'danger');
    }
  });
  const table = document.getElementById('productsTable');
  if (table) {
    table.addEventListener('click', async (e) => {
      const btn = e.target.closest('button.btn-edit');
      if (!btn) return;

      const id = btn.dataset.id;
      if (!id) return;

      try {
        const res = await fetch(`/greencart/public/api/products?id=${encodeURIComponent(id)}`);
        const data = await res.json();

        if (!res.ok || !data.product) {
          showAlert(data.error || 'Erreur lors du chargement du produit', 'danger');
          return;
        }

        const p = data.product;
        document.getElementById('productId').value = p.id;
        document.getElementById('productName').value = p.name;
        document.getElementById('productQuantity').value = p.quantity;
        document.getElementById('productPrice').value = Number(p.price).toFixed(2);
        document.getElementById('productCategory').value = p.category || 'Autre';

        document.getElementById('modalTitle').textContent = 'Modifier le produit';
        const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal'));
        modal.show();
      } catch (err) {
        console.error('Erreur chargement produit:', err);
        showAlert('Impossible de charger le produit', 'danger');
      }
    });
  }
}
