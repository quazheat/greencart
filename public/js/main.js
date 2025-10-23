// js/main.js
import { typingTitleEffect, generatePetals } from './animations.js';
import { apiMe } from './api.js';
import { state } from './state.js';

import { handleLogin, handleLogout, showLoginPage, showMainApp } from './ui/login.js';
import { renderProductsTable, attachTableHandlers } from './ui/table.js';
import { attachExportImportHandlers } from './ui/exportImport.js';
import { attachProductHandlers } from './ui/products.js';
import { attachSearchHandlers } from './ui/search.js';
import { renderAnalyticsDashboard } from './ui/analytics.js';
import { attachUserHandlers } from './ui/users.js';
import { updateStats } from './ui/stats.js';
import { showAlert } from './ui/alerts.js';

// Утилиты
function bindOnce(el, type, handler) {
  if (!el || !type || !handler || !el.addEventListener) return;
  if (el.dataset?.bound === '1') return;
  el.dataset.bound = '1';
  el.addEventListener(type, handler);
}

function ensurePageSizeBinding() {
  const sel = document.getElementById('pageSizeSelect');
  if (!sel) return;
  const current = Number(localStorage.getItem('pageSize') || state.pageSize || 10);
  if ([...sel.options].some(o => Number(o.value) === current)) {
    sel.value = String(current);
  }
  bindOnce(sel, 'change', (e) => {
    const v = Math.max(1, Number(e.target.value || 10));
    state.pageSize = v;
    localStorage.setItem('pageSize', String(v));
    state.currentPage = 1;
    renderProductsTable({ useCache: false, scroll: true });
  });
}

function bindLogoutButton() {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) bindOnce(logoutBtn, 'click', handleLogout);
}

function bindLoginForm() {
  const loginForm = document.getElementById('loginForm');
  if (loginForm) bindOnce(loginForm, 'submit', handleLogin);
}

function initPerfToggle() {
  document.querySelector('#perfToggle')?.addEventListener('click', () => {
    document.body.classList.toggle('perf');
  });
}

function setYear() {
  const yearEl = document.getElementById('nf-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// Boot
document.addEventListener('DOMContentLoaded', async () => {
  typingTitleEffect();
  generatePetals();

  document.getElementById('analyticsBtn')?.remove();

  initPerfToggle();
  setYear();
  attachUserHandlers();
  attachTableHandlers();
  attachProductHandlers();
  attachExportImportHandlers();
  bindLoginForm();
  bindLogoutButton();
  ensurePageSizeBinding();

  try {
    const me = await apiMe();
    if (me.ok) {
      state.currentUser = me.user;
      const cu = document.getElementById('currentUser');
      if (cu) cu.textContent = me.user.username;

      showMainApp();
      
      attachSearchHandlers();
      await renderProductsTable();
      updateStats();

      await renderAnalyticsDashboard();

      showAlert(`Bienvenue, ${me.user.username} 👋`, 'success');
    } else {
      showLoginPage();
    }
  } catch (err) {
    console.warn('Pas de session active', err);
    showLoginPage();
  }
});
