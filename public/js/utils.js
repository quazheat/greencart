export const $ = id => document.getElementById(id);

export function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function getCategoryClass(category) {
  const map = {
    'Électronique': 'badge-electronique',
    'Alimentaire': 'badge-alimentaire',
    'Vêtements': 'badge-vetements',
    'Meubles': 'badge-meubles',
    'Autre': 'badge-autre',
  };
  return map[category] || 'badge-autre';
}
