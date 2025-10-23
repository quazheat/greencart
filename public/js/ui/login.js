import { apiLogin, apiLogout } from '../api.js';
import { state } from '../state.js';
import { showAlert } from './alerts.js';
import { renderProductsTable } from './table.js';
import { updateStats } from './stats.js';

export async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await apiLogin(username, password);
    if (res.ok) {
      state.currentUser = res.user;
      document.getElementById('currentUser').textContent = res.user.username;
      showMainApp();
      renderProductsTable();
      updateStats();
      showAlert('✅ Connecté avec succès', 'success');
    } else {
      showAlert('Identifiants invalides', 'danger');
    }
  } catch (err) {
    showAlert(err.error || 'Erreur de connexion', 'danger');
  }
}

export async function handleLogout() {
  if (!confirm('Voulez-vous vous déconnecter ?')) return;
  try {
    await apiLogout();
    state.currentUser = null;
    showLoginPage();
    showAlert('Déconnecté avec succès', 'info');
  } catch {
    showAlert('Erreur lors de la déconnexion', 'danger');
  }
}

export function showMainApp() {
  document.getElementById('loginPage')?.classList.add('hidden');
  document.getElementById('mainApp')?.classList.remove('hidden');
}

export function showLoginPage() {
  document.getElementById('loginPage')?.classList.remove('hidden');
  document.getElementById('mainApp')?.classList.add('hidden');
}
