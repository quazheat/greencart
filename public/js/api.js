const API_BASE = '/greencart/public/api';

async function api(path, opts = {}) {
  const options = { ...opts };
  options.headers = { ...(opts.headers || {}) };

  if (!(options.body instanceof FormData) && !options.headers['Content-Type']) {
    options.headers['Content-Type'] = 'application/json';
  }
  options.headers['Accept'] = options.headers['Accept'] || 'application/json';
  options.credentials = 'same-origin';

  const url = API_BASE + path;

  try {
    const r = await fetch(url, options);
    const ct = r.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = await r.json();
      if (!r.ok) throw data;
      return data;
    } else {
      if (!r.ok) throw { ok: false, error: 'HTTP ' + r.status };
      return r;
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    console.error('API fetch error', { url, opts, err });
    throw err;
  }
}

// === AUTH ===
export const apiLogin = (u, p) => api('/auth', { method: 'POST', body: JSON.stringify({ username: u, password: p }) });
export const apiMe = () => api('/auth', { method: 'GET' });
export const apiLogout = () => api('/auth', { method: 'DELETE' });

// === PRODUCTS ===
export const apiListProducts = (page = 1, pageSize = 10, search = '', signal) => {
  const qs = new URLSearchParams({ page, pageSize });
  if (search) qs.set('search', search);
  const opts = { method: 'GET' };
  if (signal) opts.signal = signal;
  return api('/products?' + qs.toString(), opts);
};

export const apiGetProduct = id => api('/products?id=' + encodeURIComponent(id), { method: 'GET' });
export const apiCreateProduct = p => api('/products', { method: 'POST', body: JSON.stringify(p) });
export const apiUpdateProduct = p => api('/products', { method: 'PUT', body: JSON.stringify(p) });
export const apiDeleteProduct = id => api('/products', { method: 'DELETE', body: JSON.stringify({ id }) });

// === USERS ===
export const apiListUsers = () => api('/users', { method: 'GET' });
export const apiCreateUser = u => api('/users', { method: 'POST', body: JSON.stringify(u) });
export const apiDeleteUser = id => api('/users?id=' + encodeURIComponent(id), { method: 'DELETE' });

// === EXPORTS ===
export function exportCSV() {
  window.location = API_BASE + '/export_csv';
}
// === ANALYTICS ===
export function apiAnalytics(kpi, params = {}) {
  const qs = new URLSearchParams({ kpi, ...params }).toString();
  return api('/analytics?' + qs, { method: 'GET' });
}
export async function exportJSON() {
  const res = await api('/products?page=1&pageSize=10000', { method: 'GET' });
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
