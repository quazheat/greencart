// === ui/table.js ===
import { apiListProducts, apiGetProduct, apiDeleteProduct } from '../api.js';
import { $, escapeHtml, getCategoryClass } from '../utils.js';
import { state } from '../state.js';
import { showAlert } from './alerts.js';
import { updateStats } from './stats.js';

//
// === Render main products table ===
//
export async function renderProductsTable({ useCache = false, scroll = false, isSort = false } = {}) {
  const tbody = $('productsTable');
  if (!tbody) return;

  const page = Math.max(1, state.currentPage);
  const pageSize = Math.max(1, state.pageSize);
  const search = String(state.searchTerm || '').trim();

  // Fetch and cache all products
  if (!useCache || !state.allProductsCache) {
    try {
      const res = await apiListProducts(1, 10000, search);
      state.allProductsCache = res.items || [];
      state.allProductsMeta = {
        total: res.total || res.items.length,
        totalQuantity: res.totalQuantity,
        totalLowStock: res.totalLowStock,
      };
    } catch (err) {
      showAlert(err.error || 'Erreur de chargement des produits', 'danger');
      return;
    }
  }

  let items = [...state.allProductsCache];

  // Apply search filter
  if (search) {
    const term = search.toLowerCase();
    items = items.filter(p => p.name.toLowerCase().includes(term));
  }

  // === Sort ===
  if (state.sortField) {
  items.sort((a, b) => {
    let valA = a[state.sortField];
    let valB = b[state.sortField];

    if (state.sortField === 'price' || state.sortField === 'quantity') {
      valA = Number(valA) || 0;
      valB = Number(valB) || 0;
    } else {
      valA = (valA ?? '').toString().toLowerCase();
      valB = (valB ?? '').toString().toLowerCase();
    }

    if (valA < valB) return state.sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return state.sortDirection === 'asc' ? 1 : -1;
    return 0;
  });
}

  // === Pagination ===
  const total = items.length;
  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  tbody.innerHTML = '';
  const frag = document.createDocumentFragment();

  if (pageItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Aucun produit</td></tr>`;
  } else {
    pageItems.forEach((p, i) => {
  const tr = document.createElement('tr');
  const qty = Number(p.quantity || 0);
  const status = qty <= 5
    ? `<span class="badge bg-warning badge-stock">Stock bas</span>`
    : `<span class="badge bg-success badge-stock">En stock</span>`;
  const categoryClass = getCategoryClass(p.category || 'Autre');

  tr.innerHTML = `
    <td>${start + i + 1}</td>
    <td title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</td>
    <td>${qty}</td>
    <td>€ ${Number(p.price || 0).toFixed(2)}</td>
    <td><span class="badge-category ${categoryClass}">${escapeHtml(p.category || 'Autre')}</span></td>
    <td>${status}</td>
    <td>
      <button class="btn btn-sm btn-info btn-edit" data-id="${escapeHtml(p.id)}"><i class="fas fa-edit"></i></button>
      <button class="btn btn-sm btn-danger btn-delete" data-id="${escapeHtml(p.id)}"><i class="fas fa-trash"></i></button>
    </td>
  `;

  // 🔥 table entry animation (slide-in left/right)
  tr.classList.add(i % 2 === 0 ? 'row-enter-left' : 'row-enter-right');
  tr.style.animationDelay = `${i * 0.05}s`;

  frag.appendChild(tr);
});
  }

  tbody.appendChild(frag);
  updateStats(state.allProductsMeta);
  renderPagination(total);

  if (scroll) {
    const tableContainer = document.querySelector('.table-container');
    if (tableContainer) tableContainer.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
}

//
// === Pagination rendering ===
//
function renderPagination(totalItems) {
  const ul = $('pagination');
  if (!ul) return;

  const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
  const cur = Math.min(Math.max(1, state.currentPage), totalPages);

  ul.innerHTML = '';

  const createBtn = (label, page, disabled = false, active = false) => {
    const li = document.createElement('li');
    li.className = 'page-item' + (active ? ' active' : '') + (disabled ? ' disabled' : '');
    const btn = document.createElement('button');
    btn.className = 'page-link';
    btn.textContent = label;
    btn.dataset.page = page;
    btn.disabled = disabled;
    if (!disabled)
      btn.addEventListener('click', () => goToPage(page));
    li.appendChild(btn);
    return li;
  };

  ul.appendChild(createBtn('«', cur - 1, cur <= 1));
  for (let p = 1; p <= totalPages; p++) {
    ul.appendChild(createBtn(p, p, false, p === cur));
  }
  ul.appendChild(createBtn('»', cur + 1, cur >= totalPages));
}

function goToPage(page) {
  state.currentPage = Math.max(1, page);
  renderProductsTable({ useCache: true, scroll: true });
}

//
// === Sorting header click logic ===
//
export function attachTableHandlers() {
  const table = $('productsTable');
  if (!table) return;

  // Edit/Delete actions
  table.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.dataset.id;

    if (btn.classList.contains('btn-delete')) {
  const productName = btn.closest('tr').querySelector('td:nth-child(2)').textContent;
  const productId = id;

  const row = btn.closest('tr');
  row.style.opacity = '0.5';
  row.style.transition = 'opacity 0.3s';

  const alertEl = showAlert(
    `Le produit <b>${escapeHtml(productName)}</b> a été supprimé. 
     <button class="btn btn-sm  ms-2" id="undoDeleteBtn">Annuler</button>`,
    'warning',
    false
  );

  let canceled = false;
  let timer;

  timer = setTimeout(async () => {
    if (!canceled) {
      try {
        await apiDeleteProduct(productId);
        showAlert(`Le produit "${productName}" a été définitivement supprimé.`, 'success');
        renderProductsTable({ useCache: false });
      } catch (err) {
        showAlert(err.error || 'Erreur lors de la suppression', 'danger');
      }
    }
    if (alertEl && alertEl.remove) alertEl.remove();
  }, 6000);

  alertEl.querySelector('#undoDeleteBtn').addEventListener('click', () => {
    canceled = true;
    clearTimeout(timer);
    row.style.opacity = '1';
    showAlert(`Suppression du produit "${productName}" annulée.`, 'info');
    alertEl.remove();
  });
    } else if (btn.classList.contains('btn-edit')) {
      try {
        const res = await apiGetProduct(id);
        console.log('Éditer produit:', res.product);
      } catch (err) {
        showAlert(err.error || 'Erreur de chargement du produit', 'danger');
      }
    }
  });

  // Sort header clicks
  const headers = document.querySelectorAll('thead th');
  headers.forEach(th => {
    th.style.cursor = 'pointer';
    th.addEventListener('click', () => {
      const text = th.textContent.toLowerCase();
      let field = null;

      if (text.includes('qt')) field = 'quantity';
      else if (text.includes('prix')) field = 'price';
      else if (text.includes('cat')) field = 'category';
      else if (text.includes('nom')) field = 'name';

      if (!field) return;

      if (state.sortField === field) {
        state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortField = field;
        state.sortDirection = 'asc';
      }

      headers.forEach(h => h.querySelector('.sort-arrow')?.remove());
      const arrow = document.createElement('span');
      arrow.classList.add('sort-arrow');
      arrow.textContent = state.sortDirection === 'asc' ? ' ▲' : ' ▼';
      th.appendChild(arrow);

      renderProductsTable({ useCache: true, isSort: true });
    });
  });
}
