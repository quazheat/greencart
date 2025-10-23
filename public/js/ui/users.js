// === ui/users.js ===
import { apiListUsers, apiCreateUser, apiDeleteUser, apiMe } from '../api.js';
import { state } from '../state.js';
import { showAlert } from './alerts.js';
import { renderProductsTable } from './table.js';

const $ = (id) => document.getElementById(id);

// === Render user management table ===
export async function renderUsersTable() {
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
      const status = u.status === 'active'
        ? `<span class="badge bg-success">Actif</span>`
        : `<span class="badge bg-secondary">Inactif</span>`;

      const delBtn = u.id !== state.currentUser?.id
        ? `<button class="btn btn-sm btn-danger btn-del-user" data-id="${u.id}">
             <i class="fas fa-trash"></i>
           </button>`
        : `<button class="btn btn-sm btn-danger" disabled>
             <i class="fas fa-ban"></i>
           </button>`;

      tr.innerHTML = `
        <td>${u.username}</td>
        <td><span class="badge ${u.role === 'admin' ? 'bg-danger' : 'bg-primary'}">${u.role}</span></td>
        <td>${status}</td>
        <td>${delBtn}</td>
      `;
      tbody.appendChild(tr);
    }

    // delete handler
    tbody.querySelectorAll('.btn-del-user').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const id = e.currentTarget.dataset.id;
        const username = e.currentTarget.closest('tr').querySelector('td:first-child').textContent;
        if (!confirm(`Supprimer l'utilisateur "${username}" ?`)) return;
        try {
          await apiDeleteUser(id);
          showAlert('Utilisateur supprimé avec succès', 'success');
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

// === Button handlers ===
export function attachUserHandlers() {
  const adminBtn = $('adminBtn');
  const addUserBtn = $('addUserBtn');
  const saveUserBtn = $('saveUserBtn');
  const backBtn = $('backToDashboard');

  if (adminBtn) {
    adminBtn.addEventListener('click', async () => {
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
  }

  if (addUserBtn) {
    addUserBtn.addEventListener('click', () => {
      $('userForm').reset();
      const modal = bootstrap.Modal.getOrCreateInstance($('userModal'));
      modal.show();
    });
  }

  if (saveUserBtn) {
    saveUserBtn.addEventListener('click', async () => {
      const username = $('newUsername').value.trim();
      const password = $('newPassword').value;
      const role = $('newRole').value;

      if (!username) return showAlert('Nom utilisateur requis', 'danger');
      if (!password) return showAlert('Mot de passe requis', 'danger');
      if (password.length < 3) return showAlert('Mot de passe trop court', 'danger');

      try {
        await apiCreateUser({ username, password, role });
        showAlert('Utilisateur créé avec succès', 'success');
        bootstrap.Modal.getOrCreateInstance($('userModal')).hide();
        renderUsersTable();
      } catch (err) {
        showAlert(err.error || 'Erreur lors de la création', 'danger');
      }
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      document.getElementById('adminPage')?.classList.add('hidden');
      document.getElementById('dashboardPage')?.classList.remove('hidden');
      renderProductsTable();
    });
  }
}
