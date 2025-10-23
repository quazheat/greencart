// === ui/analytics.js ===
import { apiAnalytics } from '../api.js';
import { showAlert } from './alerts.js';
console.log('[analytics] module loaded');
const escapeHtml = (s) => String(s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/>/g,'&gt;').replace(/"/g,'&quot;')
  .replace(/'/g,'&#39;');
/* ---------- one-time CSS for BRICK layout + tooltip ---------- */
(function injectAnalyticsStyles() {
  if (document.getElementById('analytics-inline-css')) return;
  const css = `
  /* KPI остаются скроллом по X, если их много */
  #kpiRow{ display:flex; gap:12px; overflow-x:auto; padding-bottom:6px }
  #kpiRow > .col-6{ flex:0 0 auto; min-width:220px; max-width:220px }

  /* КИРПИЧ: слева график, справа легенда */
  .brick{
    display:flex; gap:16px; align-items:stretch;
  }
  .brick-left{ flex: 0 0 360px; max-width: 100%; }
  .brick-left canvas{ width:100%; height:320px; display:block }
  .brick-right{
    flex: 1 1 auto;
    display:flex; flex-direction:column; min-width:220px;
  }
  .legend-list{ border:1px solid rgba(0,0,0,.06); border-radius:12px; padding:10px; background:rgba(255,255,255,.6) }
  .legend-row{
    display:flex; align-items:center; gap:.5rem; padding:6px 8px; border-radius:8px;
  }
  .legend-row + .legend-row{ margin-top:4px }
  .legend-row .pie-dot{ width:12px; height:12px; border-radius:3px; display:inline-block }
  .legend-row .label{ font-weight:600 }
  .legend-row .count{ margin-left:auto; color:#6b6b78; font-weight:600; font-size:.9rem }
  .legend-row.active{ outline:2px solid rgba(0,0,0,.08); background:rgba(0,0,0,.04) }

  /* адаптация для узких экранов: кирпич складывается в колонку */
  @media (max-width: 768px){
    .brick{ flex-direction:column }
    .brick-left{ flex:0 0 auto }
  }

  /* Tooltip над пай-чартом */
  .pie-tooltip{
    position: fixed; z-index: 9999; pointer-events: none;
    background: rgba(255,255,255,.96); border:1px solid rgba(0,0,0,.08);
    border-radius:10px; box-shadow:0 8px 28px rgba(43,38,65,.12);
    padding:8px 10px; font:600 13px Poppins, system-ui, sans-serif;
    color:#2b2b3a; transform: translate(12px,12px); display:none;
  }
  .pie-tooltip .pie-dot{ width:10px; height:10px; border-radius:3px; display:inline-block; margin-right:6px; vertical-align:middle }
  `;
  const style = document.createElement('style');
  style.id = 'analytics-inline-css';
  style.textContent = css;
  document.head.appendChild(style);
})();

/* ---------- DOM scaffold (VERTICAL bricks) ---------- */
function ensureAnalyticsContainer() {
  let host = document.getElementById('analyticsPanel');
  if (!host) {
    host = document.createElement('div');
    host.id = 'analyticsPanel';
    host.className = 'analytics-panel container my-3';
    const content = document.querySelector('#mainApp .container-fluid');
    (content || document.body).insertAdjacentElement('afterbegin', host);
  }

  host.innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3">
      <h3 class="m-0">📊 Analytics</h3>
      <div class="btn-group">
        <button class="btn btn-sm  btn-primary" id="refreshAnalyticsBtn">Rafraîchir</button>
      </div>
    </div>

    <div id="kpiRow" class="row g-3"></div>

    <!-- Brick 1: Par catégorie (таблица) -->
    <div class="card mt-2"><div class="card-body">
      <h5 class="card-title">Par catégorie</h5>
      <div id="byCategory"></div>
    </div></div>

    <!-- Brick 2: Price distribution — слева круг, справа легенда -->
    <div class="card mt-2"><div class="card-body">
      <div class="d-flex justify-content-between align-items-center">
        <h5 class="card-title mb-0">Distribution des prix</h5>
        <button class="btn btn-sm  btn-primary" id="downloadPricePie">Télécharger PNG</button>
      </div>
      <div class="brick mt-3">
        <div class="brick-left">
          <canvas id="pricePieCanvas"></canvas>
        </div>
        <div class="brick-right">
          <div id="pricePieLegend" class="legend-list"></div>
        </div>
      </div>
    </div></div>

    <!-- Brick 3: Low stock (таблица) -->
    <div class="card mt-2"><div class="card-body">
      <h5 class="card-title">Low stock</h5>
      <div id="lowStockTable"></div>
    </div></div>
  `;
  return host;
}

/* ---------- helpers ---------- */
function kpiCard(title, value, subtitle = '') {
  return `
    <div class="col-6 col-md-3">
      <div class="card shadow-sm h-100">
        <div class="card-body">
          <div class="text-muted small">${title}</div>
          <div class="fs-4 fw-bold kpi-value">${value}</div>
          ${subtitle ? `<div class="small text-muted">${subtitle}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}
const fmtEUR = (v) => {
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(v));
  } catch {
    return `€\u00A0${Number(v).toFixed(2)}`; // фолбэк
  }
};
function tableHTML(headers, rows) {
  const head = `<thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
  return `<div class="table-responsive"><table class="table table-sm align-middle">${head}${body}</table></div>`;
}
function progressBar(pct, label='') {
  const v = Math.max(0, Math.min(100, pct|0));
  return `
    <div class="progress" style="height:8px">
      <div class="progress-bar" role="progressbar" style="width:${v}%"></div>
    </div>
    ${label ? `<div class="small text-muted mt-1">${label}</div>` : ''}
  `;
}

/* ---------- PIE CHART + hover ---------- */
function createTooltip() {
  let tip = document.getElementById('pieTooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'pieTooltip';
    tip.className = 'pie-tooltip';
    document.body.appendChild(tip);
  }
  return tip;
}

function drawPie(canvas, items, title = '', hoverKey = null) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  const cssW = canvas.clientWidth || 360;
  const cssH = 320;

  canvas.width  = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);

  const W = cssW, H = cssH;
  const cx0 = Math.min(W, 360) / 2 + 10;
  const cy0 = H / 2;
  const baseR  = Math.min(cx0, cy0) - 10;

  ctx.clearRect(0,0,W,H);

  const total = items.reduce((s,i)=>s+i.value,0) || 1;
  let start = -Math.PI/2;

  const slices = [];

  // коэффициенты увеличения/уменьшения
  const ENLARGE = 1.08;  // наведённый
  const SHRINK  = 0.92;  // остальные
  const OFFSET  = 8;     // «взрыв» по биссектору в px

  items.forEach((it) => {
    const angle = (it.value / total) * Math.PI * 2;
    const end = start + angle;

    // какой коэффициент радиуса применяем для этого сектора
    const isHover = hoverKey && String(hoverKey) === String(it.key);
    const k = hoverKey ? (isHover ? ENLARGE : SHRINK) : 1;

    // смещение центра для наведённого сектора (немного наружу)
    const mid = (start + end) / 2;
    const ox = isHover ? Math.cos(mid) * OFFSET : 0;
    const oy = isHover ? Math.sin(mid) * OFFSET : 0;

    const cx = cx0 + ox;
    const cy = cy0 + oy;
    const r  = baseR * k;

    // сам сектор
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = it.color;
    ctx.fill();

    // проценты (если достаточно места — как раньше)
    const pct = (it.value / total) * 100;
    if (pct >= 5) {
      const lx = cx + Math.cos(mid) * (r * 0.62);
      const ly = cy + Math.sin(mid) * (r * 0.62);
      ctx.fillStyle = '#1b1b1b';
      ctx.font = 'bold 12px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(pct)}%`, lx, ly);
    }

    slices.push({ start, end, color: it.color, label: it.label, key: it.key, count: it.count, pct: Math.round(pct) });
    start = end;
  });

  if (title) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.font = '600 14px Poppins, sans-serif';
    ctx.fillText(title, 14, 22);
  }

  
  canvas._pieMeta = { cx: cx0, cy: cy0, r: baseR, slices };
}


function hitTestPie(canvas, x, y) {
  const m = canvas._pieMeta; if (!m) return null;
  const rect = canvas.getBoundingClientRect();
  const px = x - rect.left;
  const py = y - rect.top;

  const dx = px - m.cx;
  const dy = py - m.cy;
  const dist = Math.sqrt(dx*dx + dy*dy);
  if (dist > m.r || dist < 0) return null;

  let ang = Math.atan2(dy, dx);
  if (ang < -Math.PI/2) ang += 2*Math.PI;

  for (const s of m.slices) {
    if (ang >= s.start && ang < s.end) return s;
  }
  return null;
}

function buildLegend(el, items) {
  el.innerHTML = items.map(it => `
    <div class="legend-row" data-key="${it.key}">
      <span class="pie-dot" style="background:${it.color}"></span>
      <span class="label">${it.label}</span>
      <span class="count">${it.count}</span>
    </div>
  `).join('');
}
function highlightLegend(container, keyOrNull){
  container.querySelectorAll('.legend-row').forEach(row=>{
    row.classList.toggle('active', keyOrNull && row.dataset.key === String(keyOrNull));
  });
}

/* ---------- RENDERS ---------- */
async function renderOverview() {
  try {
    const host = document.getElementById('kpiRow');
    const { ok, data, error } = await apiAnalytics('overview');
    if (!ok) { showAlert(error || 'Erreur analytics: overview', 'danger'); return; }

    host.innerHTML = [
      kpiCard('SKU', data.skus),
      kpiCard('Qté totale', data.total_qty),
      kpiCard('Valeur stock', fmtEUR(data.inventory_value)),
      kpiCard('Prix moyen', fmtEUR(data.avg_price), `médiane ${fmtEUR(data.median_price)}`),
    ].join('');

    // --- LOW STOCK PREVIEW (idempotent + remember "open" state)
    // удаляем предыдущую вставку, если была
    document.getElementById('lowStockPreview')?.remove();

    // тянем фактические позиции
    const { ok: okLs, items: lsItems } = await apiAnalytics('lowstock', { threshold: 5, limit: 50 });

    const wrap = document.createElement('div');
    wrap.id = 'lowStockPreview';
    wrap.className = 'mt-2 small text-muted';

    // Сохраняем/восстанавливаем состояние "open" у <details>
    const LS_KEY = 'analytics.lowstock.detailsOpen';
    const savedOpen = localStorage.getItem(LS_KEY);
    const shouldBeOpen = savedOpen === null ? true : savedOpen === '1'; // по умолчанию — открыто

    if (okLs && Array.isArray(lsItems) && lsItems.length) {
      const top = lsItems.slice(0, 8);
      const list = top.map(p =>
        `<li>${escapeHtml(p.name)} — <b>${p.quantity}</b> (${escapeHtml(p.category || '—')})</li>`
      ).join('');

      // details с контролем open
      wrap.innerHTML = `
        <details id="lowStockDetails" ${shouldBeOpen ? 'open' : ''}>
          <summary>⚠️ Low stock: <b>${data.low_stock_count}</b></summary>
          <ul class="mt-2 mb-2">
            ${list}
          </ul>
        </details>
      `;

      // слушатель: запомнить состояние
      const det = wrap.querySelector('#lowStockDetails');
      det?.addEventListener('toggle', () => {
        localStorage.setItem(LS_KEY, det.open ? '1' : '0');
      });

    } else {
      // fallback — только число (если API вдруг вернул пусто/ошибку)
      wrap.textContent = `⚠️ Low stock: ${data.low_stock_count}`;
    }

    // вставляем ПОД KPI и перед остальными кирпичами
    host.parentElement.appendChild(wrap);
  } catch (e) {
    showAlert('Erreur réseau: overview', 'danger');
  }
}



async function renderByCategory() {
  try {
    const box = document.getElementById('byCategory');
    const { ok, rows, error } = await apiAnalytics('byCategory', { threshold: 5 });
    if (!ok) { box.innerHTML = `<div class="text-danger">${error||'Erreur'}</div>`; return; }

    const totalValue = rows.reduce((s,r)=>s+Number(r.value||0),0) || 1;
    const trs = rows.map(r=>{
      const pct = Math.round(100 * Number(r.value||0) / totalValue);
      return [
        r.category || 'Autre',
        r.skus,
        r.qty,
        `€ ${Number(r.value||0).toFixed(2)}`,
        progressBar(pct, pct + '%'),
        r.low_count
      ];
    });
    box.innerHTML = tableHTML(['Catégorie','SKU','Qté','Valeur','Part','Low'], trs);
  } catch (e) {
    showAlert('Erreur réseau: catégories', 'danger');
  }
}

async function renderPriceBuckets() {
  try {
    const canvas = document.getElementById('pricePieCanvas');
    const legend = document.getElementById('pricePieLegend');
    const btn = document.getElementById('downloadPricePie');

    const { ok, buckets, error } = await apiAnalytics('pricebuckets');
    if (!ok) {
      canvas.replaceWith(Object.assign(document.createElement('div'), { innerHTML: `<div class="text-danger">${error||'Erreur'}</div>`}));
      return;
    }

    const LABELS = [
      ['p_lt_5', '<5'], ['p_5_10', '5–10'], ['p_10_20', '10–20'],
      ['p_20_50', '20–50'], ['p_50_100', '50–100'], ['p_100_200', '100–200'],
      ['p_200_plus', '200+']
    ];
    const COLORS = ['#8ec5ff','#a8f7c6','#ffb2cf','#c9b7ff','#ffd9b6','#b0e0ff','#f7c0e0'];

    const items = LABELS.map(([key,label],i) => ({
      key, label,
      count: Number(buckets?.[key] || 0),
      value: Number(buckets?.[key] || 0),
      color: COLORS[i % COLORS.length],
    })).filter(x => x.count > 0);

    if (!items.length) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      legend.innerHTML = '<div class="text-muted">Aucune donnée</div>';
      return;
    }

    // --- рисуем и строим легенду
    drawPie(canvas, items, '', null);
    buildLegend(legend, items);

    // --- tooltip (вернули!)
    const tooltip = createTooltip();

    // hover-перерисовка
    const setHover = (keyOrNull) => {
      canvas._hoverKey = keyOrNull;
      drawPie(canvas, items, '', canvas._hoverKey);
    };

    const onMove = (e) => {
      const s = hitTestPie(canvas, e.clientX, e.clientY);
      if (s) {
        tooltip.style.display = 'block';
        tooltip.style.left = `${e.clientX}px`;
        tooltip.style.top  = `${e.clientY}px`;
        tooltip.innerHTML = `
          <span class="pie-dot" style="background:${s.color}"></span>
          ${s.label} — <b>${s.pct}%</b> <span class="text-muted">(${s.count})</span>
        `;
        setHover(s.key);
        highlightLegend(legend, s.key);
      } else {
        tooltip.style.display = 'none';
        setHover(null);
        highlightLegend(legend, null);
      }
    };

    const onLeave = () => {
      tooltip.style.display = 'none';
      setHover(null);
      highlightLegend(legend, null);
    };

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseleave', onLeave);

    // --- hover и из легенды
    legend.addEventListener('mouseover', (e) => {
      const row = e.target.closest('.legend-row');
      if (!row) return;
      const key = row.dataset.key;
      highlightLegend(legend, key);
      setHover(key);
    });
    legend.addEventListener('mouseleave', () => {
      highlightLegend(legend, null);
      setHover(null);
    });

    // --- ресайз
    let ro;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => drawPie(canvas, items, '', canvas._hoverKey || null));
      ro.observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', () => drawPie(canvas, items, '', canvas._hoverKey || null));
    }

    // --- экспорт PNG c легендой
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const dpr = window.devicePixelRatio || 1;
        const chartW = canvas.clientWidth || 360;
        const chartH = 320;
        const legendW = 220;

        const out = document.createElement('canvas');
        out.width  = Math.round((chartW + legendW) * dpr);
        out.height = Math.round(chartH * dpr);
        const ctx = out.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, out.width / dpr, out.height / dpr);

        ctx.drawImage(canvas, 0, 0, chartW, chartH);

        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.font = '600 14px Poppins, sans-serif';
        ctx.fillText('Distribution des prix', 14, 22);

        // локальная вспомогательная
        const drawLegend = (ctx2, items2, x, y) => {
          const lh = 20;
          const total = items2.reduce((s, i) => s + (Number(i.value) || 0), 0) || 1;
          ctx2.font = '600 12px Poppins, sans-serif';
          items2.forEach(it => {
            const cnt = Number(it.count) || 0;
            const pct = Math.round((cnt / total) * 100);
            ctx2.fillStyle = it.color; ctx2.fillRect(x, y - 9, 12, 12);
            ctx2.fillStyle = '#2b2b3a'; ctx2.fillText(`${it.label} — ${pct}% (${cnt})`, x + 18, y);
            y += lh;
          });
        };
        drawLegend(ctx, items, chartW + 18, 40);

        const a = document.createElement('a');
        a.download = `price_distribution_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.png`;
        a.href = out.toDataURL('image/png');
        a.click();
      });
    }
  } catch (e) {
    showAlert('Erreur réseau: price buckets', 'danger');
  }
}


async function renderLowStock() {
  try {
    const box = document.getElementById('lowStockTable') || document.getElementById('lowStock');
    if (!box) return;
    box.textContent = '';
    const { ok, items, error } = await apiAnalytics('lowstock', { threshold: 5, limit: 200 });
    if (!ok) { box.innerHTML = `<div class="text-danger">${error||'Erreur'}</div>`; return; }
    if (!Array.isArray(items)) {
        box.innerHTML = `<div class="text-muted">Low stock: ${Number(items)||0}</div>`;
        return;
    }
    const rows = (items||[]).map(p=>[
      p.name,
      p.category || '—',
      p.quantity,
      `€ ${Number(p.price).toFixed(2)}`,
      `€ ${Number(p.value||0).toFixed(2)}`
    ]);
    box.innerHTML = tableHTML(['Produit','Catégorie','Qté','Prix','Valeur'], rows);
  } catch (e) {
    showAlert('Erreur réseau: low stock', 'danger');
  }
}

/* ---------- init ---------- */
export async function renderAnalyticsDashboard() {
  console.log('[analytics] renderAnalyticsDashboard() called');
  ensureAnalyticsContainer();
  await Promise.allSettled([
    renderOverview(),
    renderByCategory(),
    renderPriceBuckets(),
    renderLowStock(),
  ]);

  const btn = document.getElementById('refreshAnalyticsBtn');
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => renderAnalyticsDashboard());
  }
}