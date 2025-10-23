import { state } from '../state.js';
import { renderProductsTable } from './table.js';

let searchTimeout;

/**
 * Attaches the live search input listeners (with debounce and ESC/Clear support)
 */
export function attachSearchHandlers() {
  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  if (!searchInput) return;

  // Prevent duplicate handlers
  if (searchInput.dataset.bound === 'true') return;
  searchInput.dataset.bound = 'true';

  const doSearch = () => {
    state.searchTerm = String(searchInput.value || '').trim();
    state.currentPage = 1;
    renderProductsTable({ useCache: false });
  };

  // Typing debounce (wait 300ms after last key)
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(doSearch, 300);
  });

  // Handle Enter/Escape keys
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimeout);
      doSearch();
    } else if (e.key === 'Escape') {
      searchInput.value = '';
      doSearch();
    }
  });

  // Clear button
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      doSearch();
    });
  }
}
