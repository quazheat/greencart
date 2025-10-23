// Keeps track of the last products request ID (used to ignore outdated API responses)
window._lastProductsRequestId = window._lastProductsRequestId || 0;

// Stores the current AbortController for an active fetch (to cancel previous requests)
window._productsAbortController = window._productsAbortController || null;

// Sequential counter for outgoing product list requests (used for response validation)
window._productsRequestId = window._productsRequestId || 0;

// Prevents attaching duplicate search input event listeners
window._searchHandlersAttached = window._searchHandlersAttached || false;

// Current sorting field (e.g., 'price', 'quantity', etc.)
window.sortField = null;

// Current sorting direction ('asc' = ascending, 'desc' = descending)
window.sortDirection = 'asc';

// Cache of the most recently loaded product page (used for client-side sorting)
window._cachedPage = null;


'use strict';
document.addEventListener("DOMContentLoaded", () => {
  const text = "🏪 GreenCart - Gestion des stocks actuels";
  const target = document.getElementById("typingTitle");
  const cursor = document.querySelector(".cursor");
  let i = 0;

  function type() {
    if (i < text.length) {
      target.textContent += text.charAt(i);
      i++;
      setTimeout(type, 80); 
    } else {
      cursor.style.display = "none"; 
    }
  }

  type();
});
  // Year in copyright
  document.getElementById('nf-year').textContent = new Date().getFullYear();

  // Generate floating petals 🌸
  (function makePetals(){
    const container = document.querySelector('.nf-petals');
    if (!container) return;
    const PETALS = 26; // tweak for “more chaos”
    const EMOJIS = ['🌸','💮','🌺','🌷'];

    for (let i = 0; i < PETALS; i++){
      const s = document.createElement('span');
      s.className = 'nf-petal';
      s.textContent = EMOJIS[Math.floor(Math.random()*EMOJIS.length)];
      const delay = (Math.random()*12).toFixed(2) + 's';
      const dur   = (10 + Math.random()*10).toFixed(2) + 's';
      const x     = Math.floor(Math.random()*100) + 'vw';
      const drift = (Math.random() * 120 - 60).toFixed(0) + 'px';
      s.style.setProperty('--delay', delay);
      s.style.setProperty('--dur', dur);
      s.style.setProperty('--x', x);
      s.style.setProperty('--drift', drift);
      s.style.left = x;
      container.appendChild(s);
    }
  })();

(function(){
const API_BASE = '/greencart/public/api';


const api = async (path, opts = {}) => {
  opts = Object.assign({}, opts); 
  opts.headers = Object.assign({}, opts.headers || {});
  if (!(opts.body instanceof FormData) && !opts.headers['Content-Type']) {
    opts.headers['Content-Type'] = 'application/json';
  }
  opts.headers['Accept'] = opts.headers['Accept'] || 'application/json';

  opts.credentials = 'same-origin';

  const url = API_BASE + path;
  try {
    const r = await fetch(url, opts);
    if (!r.ok && r.status === 404) console.error('API 404 — url:', url, 'method:', opts.method || 'GET');
    const ct = r.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = await r.json();
      if (!r.ok) throw data;
      return data;
    } else {
      if (!r.ok) throw { ok:false, error: 'HTTP ' + r.status };
      return r;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    console.error('API fetch error', { url, opts, err });
    throw err;
  }
};

// Fonctions API
async function apiLogin(username, password) {
  return api('/auth', { method: 'POST', body: JSON.stringify({ username, password }) });
}

async function apiMe() {
  return api('/auth', { method: 'GET' });
}

async function apiLogout() {
  return api('/auth', { method: 'DELETE' });
}

// Работа с продуктами
async function apiListProducts(page = 1, pageSize = 10, search = '', signal = undefined) {
  const qs = new URLSearchParams({ page, pageSize });
  if (search) qs.set('search', search);
  const opts = { method: 'GET' };
  if (signal) opts.signal = signal;
  return api('/products?' + qs.toString(), opts);
}

async function apiGetProduct(id) {
  return api('/products?id=' + encodeURIComponent(id), { method: 'GET' });
}

async function apiCreateProduct(p) {
  return api('/products', { method: 'POST', body: JSON.stringify(p) });
}

async function apiUpdateProduct(p) {
  return api('/products', { method: 'PUT', body: JSON.stringify(p) });
}

async function apiDeleteProduct(id) {
  return api('/products', { method: 'DELETE', body: JSON.stringify({ id }) });
}

async function apiListUsers() {
  return api('/users', { method: 'GET' });
}

async function apiCreateUser(u) {
  return api('/users', { method: 'POST', body: JSON.stringify(u) });
}

async function apiDeleteUser(id) {
  return api('/users?id=' + encodeURIComponent(id), { method: 'DELETE' });
}

function exportCSV() {
  window.location = API_BASE + '/export_csv';
}

async function exportJSON() {
  const res = await api('/products?page=1&pageSize=1000', { method: 'GET' });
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
}

// Helpers
const $ = id => document.getElementById(id);
const escapeHtml = s => {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

// Fonction pour obtenir la classe CSS basée sur la catégorie
function getCategoryClass(category) {
    const categoryMap = {
        'Électronique': 'badge-electronique',
        'Alimentaire': 'badge-alimentaire', 
        'Vêtements': 'badge-vetements',
        'Meubles': 'badge-meubles',
        'Autre': 'badge-autre'
    };
    return categoryMap[category] || 'badge-autre';
}

// State
window.currentPage = 1;
window.pageSize = Number(localStorage.getItem('pageSize') || 10);
window.searchTerm = '';

// Gestion de la connexion
async function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  const usernameInput = $('username');
  const passwordInput = $('password');
  const u = (usernameInput?.value || '').trim();
  const p = passwordInput?.value || '';

  try {
    const res = await apiLogin(u, p);
    if (res.ok) {
      window.currentUser = res.user;

      if (usernameInput) usernameInput.value = '';
      if (passwordInput) passwordInput.value = '';

      document.getElementById('currentUser').textContent = res.user.username;
      const adminBtn = document.getElementById('adminBtn');
      if (adminBtn) {
        adminBtn.style.display = res.user.role === 'admin' ? 'inline-block' : 'none';
      }

      showMainApp();
      showAlert('Connecté avec succès', 'success');
      renderProductsTable();
      updateStats();
    }
  } catch (err) {
    showAlert(err.error || 'Échec de la connexion', 'danger', true);
  }
}


async function handleLogout(){
  if (!confirm('Voulez-vous vous déconnecter ?')) return;
  try { 
    await apiLogout(); 
    showLoginPage(); 
    showAlert('Déconnecté avec succès', 'info'); 
  } catch(e){ 
    showAlert('Erreur lors de la déconnexion', 'danger'); 
  }
}

// Gestion des produits
// === Cache global de la page des produits ===
window._cachedPage = null;

// === Fonction principale d'affichage du tableau des produits ===
async function renderProductsTable(opts = {}) {
  const {
    useCache = false,
    preserveScroll = false,
    isSort = false,
    scroll = false
  } = typeof opts === 'boolean' ? { scroll: opts } : opts;

  const tbody = document.getElementById('productsTable');
  if (!tbody) return;

  const page = Math.max(1, Number(window.currentPage || 1));
  const pageSize = Math.max(1, Number(window.pageSize || 10));
  const search = String(window.searchTerm || '').trim();

  if (!useCache || !window._allProductsCache) {
    try {
      const res = await apiListProducts(1, 10000, search); 
      window._allProductsCache = Array.isArray(res.items) ? res.items : [];
      window._allProductsMeta = {
        total: res.total || window._allProductsCache.length,
        totalQuantity: res.totalQuantity,
        totalLowStock: res.totalLowStock
      };
    } catch (err) {
      console.error('Erreur lors du chargement complet des produits', err);
      showAlert(err.error || 'Erreur de chargement des produits', 'danger');
      return;
    }
  }

  let items = [...window._allProductsCache];

  if (search) {
    const term = search.toLowerCase();
    items = items.filter(p =>
      String(p.name).toLowerCase().includes(term) ||
      String(p.quantity).includes(term)
    );
  }

  if (window.sortField) {
    items.sort((a, b) => {
      let valA = a[window.sortField];
      let valB = b[window.sortField];
      if (window.sortField === 'price' || window.sortField === 'quantity') {
        valA = Number(valA);
        valB = Number(valB);
      } else if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }
      if (valA < valB) return window.sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return window.sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }

  const total = items.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const pageItems = items.slice(start, end);

  if (!pageItems.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Aucun produit trouvé</td></tr>`;
    renderPagination(total);
    updateStats({ items: [], totalItems: total });
    return;
  }

  const frag = document.createDocumentFragment();
  pageItems.forEach((p, i) => {
    const tr = document.createElement('tr');
    const qty = Number(p.quantity || 0);
    const status = qty <= 5
      ? `<span class="badge bg-warning badge-stock">Stock bas</span>`
      : `<span class="badge bg-success badge-stock">En stock</span>`;
    const categoryClass = getCategoryClass(p.category || 'Autre');

    tr.innerHTML = `
      <td>${start + i + 1}</td>
      <td title="${escapeHtml(p.name)}" style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${escapeHtml(p.name)}
      </td>
      <td>${qty}</td>
      <td>€ ${Number(p.price || 0).toFixed(2)}</td>
      <td><span class="badge-category ${categoryClass}">${escapeHtml(p.category || 'Autre')}</span></td>
      <td>${status}</td>
      <td>
        <button class="btn btn-sm btn-info btn-edit" data-id="${escapeHtml(p.id)}"><i class="fas fa-edit"></i></button>
        <button class="btn btn-sm btn-danger btn-delete" data-id="${escapeHtml(p.id)}"><i class="fas fa-trash"></i></button>
      </td>
    `;
    if (!isSort) {
      tr.classList.add(i % 2 === 0 ? 'row-enter-left' : 'row-enter-right');
      tr.style.animationDelay = `${i * 0.05}s`;
    }
    frag.appendChild(tr);
  });

  tbody.replaceChildren(frag);
  renderPagination(total);
  updateStats({
    items,
    totalItems: total,
    totalQuantity: window._allProductsMeta?.totalQuantity,
    totalLowStock: window._allProductsMeta?.totalLowStock
  });

  if (scroll) {
    document.querySelector('.table-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}



const headers = document.querySelectorAll('thead th');
headers.forEach(th => {
  th.style.cursor = 'pointer';

  th.addEventListener('click', () => {
    const text = th.textContent.trim().toLowerCase();
    let field = null;

    if (text.includes('qt')) field = 'quantity';
    else if (text.includes('prix')) field = 'price';
    else if (text.includes('cat')) field = 'category';
    else if (text.includes('statut')) field = 'quantity'; 

    if (!field) return;

    if (window.sortField === field) {
      window.sortDirection = window.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      window.sortField = field;
      window.sortDirection = 'asc';
    }

    headers.forEach(h => {
      h.querySelector('.sort-arrow')?.remove();
    });

    const arrow = document.createElement('span');
    arrow.classList.add('sort-arrow');
    arrow.textContent = window.sortDirection === 'asc' ? ' ▲' : ' ▼';
    th.appendChild(arrow);

    renderProductsTable({ useCache: true, preserveScroll: true, isSort: true });

  });
});


function renderPagination(totalItems) {
  const ul = $('pagination');
  if (!ul) return;
  ul.innerHTML = '';

  totalItems = Number(totalItems || 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / window.pageSize));
  const cur = Math.min(Math.max(1, window.currentPage || 1), totalPages);

  const createBtn = (label, page, disabled = false, active = false) => {
    const li = document.createElement('li');
    li.className = 'page-item' + (active ? ' active' : '') + (disabled ? ' disabled' : '');
    const btn = document.createElement('button');
    btn.className = 'page-link';
    btn.type = 'button';
    btn.textContent = label;
    btn.dataset.page = String(page);
    if (!disabled) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        goToPage(Number(btn.dataset.page));
      });
    } else {
      btn.disabled = true;
    }
    li.appendChild(btn);
    return li;
  };

  ul.appendChild(createBtn('«', Math.max(1, cur - 1), cur <= 1));

  const maxButtons = 5;
  let start = Math.max(1, cur - Math.floor(maxButtons / 2));
  let end = Math.min(totalPages, start + maxButtons - 1);
  if (end - start + 1 < maxButtons) start = Math.max(1, end - maxButtons + 1);

  if (start > 1) {
    ul.appendChild(createBtn('1', 1));
    if (start > 2) {
      const li = document.createElement('li');
      li.className = 'page-item disabled';
      li.innerHTML = `<span class="page-link">...</span>`;
      ul.appendChild(li);
    }
  }

  for (let p = start; p <= end; p++) ul.appendChild(createBtn(String(p), p, false, p === cur));

  if (end < totalPages) {
    if (end < totalPages - 1) {
      const li = document.createElement('li');
      li.className = 'page-item disabled';
      li.innerHTML = `<span class="page-link">...</span>`;
      ul.appendChild(li);
    }
    ul.appendChild(createBtn(String(totalPages), totalPages));
  }

  ul.appendChild(createBtn('»', Math.min(totalPages, cur + 1), cur >= totalPages));
}

function goToPage(page) {
  page = Math.max(1, Number(page || 1));
  window.currentPage = page;
  renderProductsTable(true);
}

async function updateStats(productsOrMeta = null) {
  try {
    let items = [];
    let totalProducts = 0;
    let totalQuantity = 0;
    let lowStock = 0;

    if (!productsOrMeta) {
      const res = await apiListProducts(1, 1000, '');
      items = res.items || [];
      totalProducts = Number(res.total ?? items.length); 
      totalQuantity = items.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      lowStock = items.filter(p => Number(p.quantity || 0) <= 5).length;
    } else if (Array.isArray(productsOrMeta)) {
      items = productsOrMeta;
      totalProducts = items.length;
      totalQuantity = items.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      lowStock = items.filter(p => Number(p.quantity || 0) <= 5).length;
    } else if (typeof productsOrMeta === 'object') {
      const meta = productsOrMeta;
      items = Array.isArray(meta.items) ? meta.items : [];
      totalProducts = Number(meta.totalItems ?? meta.total ?? items.length);
      totalQuantity = typeof meta.totalQuantity === 'number'
        ? meta.totalQuantity
        : items.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      lowStock = typeof meta.totalLowStock === 'number'
        ? meta.totalLowStock
        : items.filter(p => Number(p.quantity || 0) <= 5).length;
    }

    if ($('totalProducts')) $('totalProducts').textContent = totalProducts;
    if ($('totalQuantity')) $('totalQuantity').textContent = totalQuantity;
    if ($('lowStock')) $('lowStock').textContent = lowStock;

    if (lowStock > 0) {
      const alertSound = $('alertSound');
      if (alertSound) {
        alertSound.play().catch(e => console.log('Audio play failed:', e));
      }
    }
  } catch (err) {
    console.error('Error updating stats:', err);
  }
}

function goToPage(page) {
  page = Math.max(1, Number(page || 1));
  window.currentPage = page;
  renderProductsTable(true);
}



(function attachSearchHandlers() {
  if (window._searchHandlersAttached) {
    // console.log('Search handlers already attached — skipping');
    return;
  }
  window._searchHandlersAttached = true;

  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClearBtn'); 
  if (!searchInput) return;

  let searchTimeout;

  const doSearch = () => {
    window.searchTerm = String(searchInput.value || '').trim();
    window.currentPage = 1;
    renderProductsTable();
  };

  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(doSearch, 300);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimeout);
      doSearch();
    }
    if (e.key === 'Escape') {
      searchInput.value = '';
      doSearch();
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      doSearch();
    });
  }

})();

// Gestion des utilisateurs
async function renderUsersTable(){
  const tbody = $('usersTable'); 
  if (!tbody) return; 
  tbody.innerHTML = '';
  
  try {
    const res = await apiListUsers();
    const users = res.users || [];
    
    if (!users.length) { 
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted">Aucun utilisateur</td></tr>`; 
      return; 
    }
    
    for (const u of users) {
      const tr = document.createElement('tr');
      const status = u.status === 'active' ? 
        `<span class="badge bg-success">Actif</span>` : 
        `<span class="badge bg-secondary">Inactif</span>`;
      
      const delBtn = u.id !== (window.currentUser?.id) ? 
        `<button class="btn btn-sm btn-danger btn-del-user" data-id="${u.id}" aria-label="Supprimer l'utilisateur ${escapeHtml(u.username)}">
          <i class="fas fa-trash"></i>
        </button>` : 
        `<button class="btn btn-sm btn-danger" disabled aria-label="Impossible de supprimer votre propre compte">
          <i class="fas fa-ban"></i>
        </button>`;
      
      tr.innerHTML = `
        <td>${escapeHtml(u.username)}</td>
        <td><span class="badge ${u.role === 'admin' ? 'bg-danger' : 'bg-primary'}">${escapeHtml(u.role)}</span></td>
        <td>${status}</td>
        <td>${delBtn}</td>
      `;
      tbody.appendChild(tr);
    }
    
    // Gestion de la suppression des utilisateurs
    tbody.querySelectorAll('.btn-del-user').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.currentTarget.dataset.id;
        const username = e.currentTarget.closest('tr').querySelector('td:first-child').textContent;
        
        if (!confirm(`Êtes-vous sûr de vouloir supprimer l'utilisateur "${username}" ?`)) return;
        
        try { 
          await apiDeleteUser(id); 
          showAlert('Utilisateur supprimé avec succès','success'); 
          renderUsersTable(); 
        } catch (err) { 
          showAlert(err.error || 'Erreur lors de la suppression', 'danger'); 
        }
      });
    });
    
  } catch (err) {
    showAlert('Accès refusé: administrateur uniquement', 'danger');
  }
}

// Gestion des alertes
function showAlert(message, type = 'success', autoHide = true) {
  const container = document.getElementById('alertContainer');
  if (!container) {
    alert(message);
    return;
  }

  const wrapper = document.createElement('div');
  wrapper.className = `alert alert-${type} alert-dismissible fade show`;
  wrapper.style.minWidth = '300px';
  wrapper.style.marginTop = '10px';
  wrapper.style.zIndex = '9999';
  wrapper.style.pointerEvents = 'auto'; 

  wrapper.innerHTML = `
    <div>${message}</div>
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button>
  `;

  container.appendChild(wrapper);

  const useBootstrap = window.bootstrap && bootstrap.Alert;
  const bsAlert = useBootstrap ? bootstrap.Alert.getOrCreateInstance(wrapper) : null;

  const closeBtn = wrapper.querySelector('.btn-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (useBootstrap) bsAlert.close();
      else wrapper.remove();
    });
  }

  if (autoHide) {
    let remaining = 3500; 
    let timerId;

    const startTimer = () => {
      timerId = setTimeout(() => {
        if (useBootstrap) bsAlert.close();
        else wrapper.remove();
      }, remaining);
      wrapper.dataset.timerStart = Date.now();
    };

    const pauseTimer = () => {
      clearTimeout(timerId);
      const elapsed = Date.now() - wrapper.dataset.timerStart;
      remaining -= elapsed;
    };

    wrapper.addEventListener('mouseenter', pauseTimer);
    wrapper.addEventListener('mouseleave', startTimer);

    startTimer(); 
  }

  return wrapper;
}


// Gestion de l'affichage des pages
function showMainApp(){ 
  document.getElementById('loginPage')?.classList.add('hidden'); 
  document.getElementById('mainApp')?.classList.remove('hidden'); 
}

function showLoginPage(){ 
  document.getElementById('loginPage')?.classList.remove('hidden'); 
  document.getElementById('mainApp')?.classList.add('hidden'); 
}

// Gestion de l'import JSON
function handleImportJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const products = JSON.parse(e.target.result);
      if (!Array.isArray(products)) {
        throw new Error('Le fichier JSON doit contenir un tableau de produits');
      }
      
      let imported = 0;
      let errors = 0;
      
      for (const product of products) {
        try {
          await apiCreateProduct({
            name: product.name,
            quantity: product.quantity,
            price: product.price,
            category: product.category || 'Autre'
          });
          imported++;
        } catch (err) {
          console.error('Error importing product:', err);
          errors++;
        }
      }
      
      showAlert(`Import terminé: ${imported} produits importés, ${errors} erreurs`, 'info');
      renderProductsTable();
      updateStats();
      
    } catch (err) {
      showAlert('Erreur lors de l\'import: ' + err.message, 'danger');
    }
    
    // Reset file input
    event.target.value = '';
  };
  
  reader.readAsText(file);
}

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
  // Gestion de la visibilité du mot de passe
  const togglePassword = document.getElementById('togglePassword');
  const passwordInput = document.getElementById('password');
  const toggleIcon = document.getElementById('togglePasswordIcon');
  
  if (togglePassword && passwordInput) {
    togglePassword.addEventListener('click', () => {
      const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
      passwordInput.setAttribute('type', type);
      toggleIcon.className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
    });
  }
  
  // Formulaire de connexion
  const loginForm = document.getElementById('loginForm');
  if (loginForm) loginForm.addEventListener('submit', handleLogin);
  
  // Déconnexion
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  
  // Export/Import
  const exportBtn = document.getElementById('exportBtn'); 
  if (exportBtn) exportBtn.addEventListener('click', exportCSV);
  
  const exportJSONBtn = document.getElementById('exportJSONBtn'); 
  if (exportJSONBtn) exportJSONBtn.addEventListener('click', exportJSON);
  
  const importJSONBtn = document.getElementById('importJSONBtn'); 
  if (importJSONBtn) importJSONBtn.addEventListener('click', () => {
    document.getElementById('importFile').click();
  });
  
  const importFile = document.getElementById('importFile');
  if (importFile) importFile.addEventListener('change', handleImportJSON);
  
  // Bouton d'ajout de produit
  document.getElementById('addProductBtn')?.addEventListener('click', () => {
    document.getElementById('productId').value = '';
    document.getElementById('productName').value = '';
    document.getElementById('productQuantity').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('productCategory').value = '';
    
    document.getElementById('modalTitle').textContent = 'Enregistrer un nouveau produit';
    const pm = bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal'));
    pm.show();
  });
  
  // Sauvegarde produit
  document.getElementById('saveProductBtn')?.addEventListener('click', async () => {
    const id = document.getElementById('productId').value || '';
    const name = document.getElementById('productName').value.trim();
    const qty = Number(document.getElementById('productQuantity').value || 0);
    const price = Number(document.getElementById('productPrice').value || 0);
    const category = document.getElementById('productCategory').value || 'Autre';
    
    if (!name) return showAlert('Le nom du produit est requis', 'danger', true);
    if (qty < 0) return showAlert('La quantité ne peut pas être négative', 'danger', true);
    if (price < 0) return showAlert('Le prix ne peut pas être négatif', 'danger', true);
    
    try {
      if (id) {
        await apiUpdateProduct({ id, name, quantity: qty, price, category });
        showAlert('Produit mis à jour avec succès', 'success');
      } else {
        await apiCreateProduct({ name, quantity: qty, price, category });
        showAlert('Produit ajouté avec succès', 'success');
      }
      
      bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal')).hide();
      renderProductsTable();
      updateStats();
    } catch (err) {
      showAlert(err.error || 'Erreur lors de l\'enregistrement', 'danger');
    }
  });
  
  // Gestion des produits (édition/suppression)
  const productsTable = document.getElementById('productsTable');
  if (productsTable) {
    productsTable.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      
      const id = btn.dataset.id;
      if (btn.classList.contains('btn-edit')) {
        try {
          const res = await apiGetProduct(id);
          const p = res.product;
          if (p) {
            document.getElementById('productId').value = p.id;
            document.getElementById('productName').value = p.name;
            document.getElementById('productQuantity').value = p.quantity;
            document.getElementById('productPrice').value = Number(p.price).toFixed(2);
            document.getElementById('productCategory').value = p.category || 'Autre';
            
            const pm = bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal'));
            document.getElementById('modalTitle').textContent = 'Modifier le produit';
            pm.show();
          }
        } catch (err) {
          showAlert(err.error || 'Erreur lors du chargement du produit', 'danger');
        }
      } else if (btn.classList.contains('btn-delete')) {
  const productName = btn.closest('tr').querySelector('td:nth-child(2)').textContent;
  const productId = id;

  const row = btn.closest('tr');
  row.style.opacity = '0.5';
  row.style.transition = 'opacity 0.3s';

  const alertEl = showAlert(
    `Le produit <b>${escapeHtml(productName)}</b> a été supprimé. 
     <button class="btn btn-sm btn-outline-light ms-2" id="undoDeleteBtn">Annuler</button>`,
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
        renderProductsTable();
        updateStats();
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
}
    });
  }
  
  // Gestion des utilisateurs
  document.getElementById('adminBtn')?.addEventListener('click', async () => {
    try {
      const res = await apiMe();
      if (!res.ok || res.user.role !== 'admin') {
        showAlert('Accès refusé: administrateur uniquement', 'danger');
        return;
      }
      
      document.getElementById('dashboardPage')?.classList.add('hidden');
      document.getElementById('adminPage')?.classList.remove('hidden');
      renderUsersTable();
    } catch (err) {
      showAlert('Erreur d\'authentification', 'danger');
    }
  });
  
  document.getElementById('addUserBtn')?.addEventListener('click', () => {
    document.getElementById('userForm').reset();
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('userModal'));
    modal.show();
  });
  
  document.getElementById('saveUserBtn')?.addEventListener('click', async () => {
    const u = document.getElementById('newUsername').value.trim();
    const p = document.getElementById('newPassword').value;
    const r = document.getElementById('newRole').value;
    
    if (!u) return showAlert('Le nom d\'utilisateur est requis', 'danger', true);
    if (!p) return showAlert('Le mot de passe est requis', 'danger', true);
    if (p.length < 3) return showAlert('Le mot de passe doit faire au moins 3 caractères', 'danger', true);
    
    try {
      await apiCreateUser({ username: u, password: p, role: r });
      showAlert('Utilisateur créé avec succès', 'success');
      bootstrap.Modal.getOrCreateInstance(document.getElementById('userModal')).hide();
      renderUsersTable();
    } catch (err) { 
      showAlert(err.error || 'Erreur lors de la création de l\'utilisateur', 'danger'); 
    }
  });
  
  document.getElementById('backToDashboard')?.addEventListener('click', () => {
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('dashboardPage')?.classList.remove('hidden');
    renderProductsTable();
  });
  
  // Recherche et pagination
  const pageSizeSelect = document.getElementById('pageSizeSelect');
  if (pageSizeSelect) {
    pageSizeSelect.value = window.pageSize;
    pageSizeSelect.addEventListener('change', function(){
      window.pageSize = Number(this.value || 10); 
      window.currentPage = 1; 
      localStorage.setItem('pageSize', window.pageSize);
      renderProductsTable();
    });
  }
  
  
  
  // Bouton retour en haut
  const scrollTopBtn = document.getElementById('scrollTopBtn');
  if (scrollTopBtn) {
    window.addEventListener('scroll', () => {
      if (window.pageYOffset > 300) {
        scrollTopBtn.style.display = 'block';
      } else {
        scrollTopBtn.style.display = 'none';
      }
    });
    
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  
  // Animation des émojis
  const animateEmojis = () => {
    const emojis = document.querySelectorAll('.emoji');
    emojis.forEach(emoji => {
      const duration = 15 + Math.random() * 10;
      const delay = Math.random() * 5;
      const left = Math.random() * 100;
      
      emoji.style.animation = `float ${duration}s ease-in-out ${delay}s infinite`;
      emoji.style.left = `${left}%`;
    });
  };
  
  // Initialisation
  (async () => {
    // Utilisateur initial depuis le serveur
    window.currentUser = window.__INITIAL_USER__;
    
    if (window.currentUser) {
      document.getElementById('currentUser').textContent = window.currentUser.username;
      const adminBtn = document.getElementById('adminBtn');
      if (adminBtn) {
        adminBtn.style.display = window.currentUser.role === 'admin' ? 'inline-block' : 'none';
      }
      showMainApp();
      renderProductsTable();
      updateStats();
      animateEmojis();
    } else {
      showLoginPage();
      animateEmojis();
    }
  })();
});
})();