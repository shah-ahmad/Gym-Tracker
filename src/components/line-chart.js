// Single-series line chart (inline SVG) with a hover/keyboard crosshair and tooltip.
//
//   renderLineChart(container, points, { label, unit, formatValue, formatX })
//   points: [{ x: 'YYYY-MM-DD', y: number }] in date order (oldest first)
//
// The chart is drawn at the container's width and redrawn when it resizes.
// X is real time (gaps between entries stay visible). Y is padded around the
// data range, not zero-based: small body-weight changes would vanish otherwise.

import { esc } from './format.js';

const H = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 48 };
const DAY = 86400000;

const observers = new WeakMap();

/** Redraw when the container's width changes (one observer per container). */
function watchWidth(container, width, redraw) {
  observers.get(container)?.disconnect();
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(() => {
    if (!container.isConnected) { observer.disconnect(); return; }
    if (Math.abs(container.clientWidth - width) > 8) redraw();
  });
  observer.observe(container);
  observers.set(container, observer);
}

const toTime = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`).getTime();

/** About 4 "nice" ticks (step 0.5 / 1 / 2 / 5 / ...) covering [min, max]. */
function niceTicks(min, max) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

export function renderLineChart(container, points, options = {}) {
  const { label, formatValue = String, formatX = String } = options;
  // Draw at the container's real width so text keeps its size on small screens.
  const W = Math.max(280, Math.round(container.clientWidth || 640));
  watchWidth(container, W, () => renderLineChart(container, points, options));
  const ys = points.map((p) => p.y);
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const t0 = toTime(points[0].x);
  const t1 = toTime(points[points.length - 1].x);
  const span = Math.max(t1 - t0, DAY);
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const px = (iso) => (points.length === 1 ? PAD.left + innerW / 2 : PAD.left + ((toTime(iso) - t0) / span) * innerW);
  const py = (v) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * innerH;
  const coords = points.map((p) => ({ ...p, cx: px(p.x), cy: py(p.y) }));

  const xLabels = coords.length === 1 ? [coords[0]] : [coords[0], coords[coords.length - 1]];
  const showMarkers = coords.length <= 31;

  container.innerHTML = `
    <div class="line-chart">
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(label)}. Use the left and right arrow keys to read each entry.">
        <g class="lc-grid">${ticks.map((t) => `<line x1="${PAD.left}" x2="${W - PAD.right}" y1="${py(t)}" y2="${py(t)}"/>`).join('')}</g>
        <g class="lc-axis-y">${ticks.map((t) => `<text x="${PAD.left - 8}" y="${py(t)}" dy="0.32em">${esc(formatValue(t))}</text>`).join('')}</g>
        <g class="lc-axis-x">${xLabels.map((p, i) => `<text x="${p.cx}" y="${H - 6}" text-anchor="${xLabels.length === 1 ? 'middle' : i === 0 ? 'start' : 'end'}">${esc(formatX(p.x))}</text>`).join('')}</g>
        <line class="lc-crosshair" y1="${PAD.top}" y2="${PAD.top + innerH}" hidden/>
        ${coords.length > 1 ? `<path class="lc-line" d="${coords.map((p, i) => `${i ? 'L' : 'M'}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join('')}"/>` : ''}
        ${showMarkers ? `<g class="lc-points">${coords.map((p) => `<circle cx="${p.cx}" cy="${p.cy}" r="4"/>`).join('')}</g>` : ''}
        <circle class="lc-active" r="5" hidden/>
        <rect class="lc-hit" x="${PAD.left - 8}" y="0" width="${innerW + 16}" height="${H}"/>
      </svg>
      <div class="lc-tooltip" role="status" hidden><strong></strong><span></span></div>
    </div>`;

  const svg = container.querySelector('svg');
  const cross = svg.querySelector('.lc-crosshair');
  const dot = svg.querySelector('.lc-active');
  const tip = container.querySelector('.lc-tooltip');
  let current = -1;

  function show(index) {
    current = index;
    const p = coords[index];
    cross.setAttribute('x1', p.cx); cross.setAttribute('x2', p.cx); cross.removeAttribute('hidden');
    dot.setAttribute('cx', p.cx); dot.setAttribute('cy', p.cy); dot.removeAttribute('hidden');
    tip.querySelector('strong').textContent = formatValue(p.y);
    tip.querySelector('span').textContent = formatX(p.x);
    tip.hidden = false;
    const box = svg.getBoundingClientRect();
    const left = (p.cx / W) * box.width;
    tip.style.left = `${Math.min(Math.max(left, 50), box.width - 50)}px`;
    tip.style.top = `${(p.cy / H) * box.height}px`;
  }

  function hide() {
    current = -1;
    cross.setAttribute('hidden', ''); dot.setAttribute('hidden', ''); tip.hidden = true; // SVG elements have no .hidden property
  }

  function nearest(clientX) {
    const box = svg.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * W;
    let best = 0;
    coords.forEach((p, i) => { if (Math.abs(p.cx - x) < Math.abs(coords[best].cx - x)) best = i; });
    return best;
  }

  svg.addEventListener('pointermove', (e) => show(nearest(e.clientX)));
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('blur', hide);
  svg.addEventListener('focus', () => show(coords.length - 1));
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (current < 0 ? coords.length - 1 : current) + (e.key === 'ArrowLeft' ? -1 : 1);
      show(Math.min(Math.max(next, 0), coords.length - 1));
    } else if (e.key === 'Escape') hide();
  });
}
