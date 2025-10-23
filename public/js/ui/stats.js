import { $ } from '../utils.js';

export function updateStats(meta) {
  if (!meta) return;
  if ($('totalProducts')) $('totalProducts').textContent = meta.total || 0;
  if ($('totalQuantity')) $('totalQuantity').textContent = meta.totalQuantity || 0;
  if ($('lowStock')) $('lowStock').textContent = meta.totalLowStock || 0;
}
