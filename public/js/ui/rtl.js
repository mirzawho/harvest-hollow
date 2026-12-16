// Physical UI geometry for either reading direction; world/camera input never goes through here.
// Native RTL scrollLeft starts at zero and goes negative; clamp Safari's elastic overscroll.
export function isRTL(row) {
  if (row?.nodeType === 1 && typeof globalThis.getComputedStyle === 'function') {
    return globalThis.getComputedStyle(row).direction === 'rtl';
  }
  return (row?.direction ?? row?.dir) === 'rtl';
}

export function scrollBounds(row = {}) {
  const width = Math.max(0, (row.scrollWidth || 0) - (row.clientWidth || 0));
  if (!width) return { min: 0, max: 0 };
  return isRTL(row) ? { min: -width, max: 0 } : { min: 0, max: width };
}

export function clampScrollLeft(row, left) {
  const { min, max } = scrollBounds(row);
  return Math.max(min, Math.min(max, Number(left) || 0));
}

/** Physical edges with content beyond them, in either reading direction. */
export function scrollEdges(row = {}, slack = 2) {
  const { min, max } = scrollBounds(row);
  const left = Math.max(min, Math.min(max, Number(row.scrollLeft) || 0));
  return { l: left > min + slack, r: left < max - slack };
}

/** Reveal an item without offsetLeft/LTR assumptions or scrolling any ancestor panel/page. */
export function revealInRow(row, item, padding = 34, center = false) {
  if (!row || !item) return;
  const r = row.getBoundingClientRect();
  const b = item.getBoundingClientRect();
  const scale = r.width / (row.offsetWidth || r.width) || 1;
  const gap = padding * scale;
  const dx = center ? (b.left + b.right - r.left - r.right) / 2
    : b.right > r.right - gap ? b.right - r.right + gap
    : b.left < r.left + gap ? b.left - r.left - gap : 0;
  if (dx || center) row.scrollLeft = clampScrollLeft(row, row.scrollLeft + dx / scale);
}

/** Centre a selected reward in its own row, preserving native RTL and CSS zoom. */
export function centerInRow(row, item) {
  revealInRow(row, item, 0, true);
}

/** DOM-order step for UI arrow navigation; never used for world/camera input. */
export function inlineKeyStep(key, row) {
  if (key === 'ArrowDown') return 1;
  if (key === 'ArrowUp') return -1;
  if (key === 'ArrowRight') return isRTL(row) ? -1 : 1;
  if (key === 'ArrowLeft') return isRTL(row) ? 1 : -1;
  return 0;
}

export function hudRowsOverlap(players, currency, rtl = false, gap = 16) {
  return rtl ? players.left < currency.right + gap : players.right > currency.left - gap;
}

/** Screen-space insets consumed by render/input, not CSS logical inset properties. */
export function layoutInsets({ mode, width, height, top = 0, bar = null, edge = null, coach = null, rtl = false }) {
  if (mode === 'desktop') return { top: 0, right: 0, bottom: 0, left: 0 };
  const viewSide = Math.max(0, edge ? (rtl ? edge.right : width - edge.left) : 0);
  const toolSide = mode === 'phone-land' ? Math.max(0, bar ? (rtl ? width - bar.left : bar.right) : 0) : 0;
  return {
    top: Math.round(top),
    right: Math.round(rtl ? toolSide : viewSide),
    bottom: mode === 'phone-land' ? 0 : Math.round(Math.max(0, height - Math.min(bar?.top ?? height, coach?.top ?? height))),
    left: Math.round(rtl ? viewSide : toolSide),
  };
}

/** Room beside the open toolbar/trays, in unzoomed HUD px. */
export function coachRoom(wrap, boxes, { rtl = false, scale = 1, width }) {
  if (!boxes.length) return null;
  const outer = rtl ? Math.max(...boxes.map((b) => b.right)) : Math.min(...boxes.map((b) => b.left));
  return {
    inset: Math.max(0, (rtl ? wrap.right - outer : outer - wrap.left) / scale),
    width: Math.max(200, Math.min(380, ((rtl ? width - outer : outer) - 30) / scale)),
  };
}
