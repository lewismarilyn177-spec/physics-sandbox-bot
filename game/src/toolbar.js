import { MATERIALS, PART_DEFS, TOOL } from './constants.js';

const TOOL_LABELS = { select: 'Select', place: 'Place', drag: 'Drag', rotate: 'Rotate', delete: 'Delete', explode: 'Explode' };
const TOOL_KEYS = { select: 'Q', place: 'W', drag: 'E', rotate: 'R', delete: 'T', explode: 'Y' };

function css() {
  if (document.getElementById('tumbleforge-toolbar-css')) return;
  const style = document.createElement('style');
  style.id = 'tumbleforge-toolbar-css';
  style.textContent = `
    #toolbar .toolbar-block { margin-top: 14px; }
    #toolbar .part-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; }
    #toolbar .part-button { min-width:0; min-height:67px; padding:5px 3px; font-size:10px; color:#b5c0c3; border-color:rgba(157,184,190,.14); }
    #toolbar .part-button canvas { display:block; width:42px; height:28px; margin:0 auto 3px; }
    #toolbar .part-button b { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--ink); font-size:10px; }
    #toolbar .part-button small { color:var(--amber-bright); }
    #toolbar .part-button.active, #toolbar .material-button.active { color:var(--cyan); border-color:var(--cyan); box-shadow:inset 0 0 16px rgba(91,214,229,.13); }
    #toolbar .material-button { min-height:42px; padding:5px 2px; font-size:10px; border-color:rgba(157,184,190,.14); }
    #toolbar .swatch { width:18px; height:18px; display:block; margin:0 auto 3px; border-radius:50%; border:2px solid rgba(255,255,255,.4); }
    #toolbar .toolbar-actions { display:grid; grid-template-columns:repeat(2,1fr); gap:7px; }
    #toolbar .toolbar-actions button { min-height:43px; padding:6px 3px; font-size:10px; }
    #toolbar .range-row { margin:10px 4px 0; color:var(--muted); font-size:10px; }
    #toolbar input[type=range] { width:100%; accent-color:var(--amber); }
    #toolbar .range-head { display:flex; justify-content:space-between; margin-bottom:2px; }
    #toolbar .toolbar-footer { display:grid; gap:7px; margin-top:12px; }
    #toolbar .toolbar-footer button { padding:8px 5px; font-size:11px; }
    #toolbar .parts-count { color:var(--cyan); text-align:center; font-size:11px; }
  `;
  document.head.appendChild(style);
}

function icon(def, material) {
  const canvas = document.createElement('canvas'); canvas.width = 84; canvas.height = 56;
  const ctx = canvas.getContext('2d'); const color = MATERIALS[material]?.strokeColor || '#f4ae4b';
  ctx.strokeStyle = color; ctx.fillStyle = MATERIALS[material]?.fillColor || '#52646a'; ctx.lineWidth = 3;
  ctx.translate(42, 28); ctx.beginPath();
  if (def.radius) ctx.arc(0, 0, Math.min(22, def.radius), 0, Math.PI * 2);
  else ctx.roundRect(-Math.min(34, def.width / 2), -Math.min(20, def.height / 2), Math.min(68, def.width), Math.min(40, def.height), 5);
  ctx.fill(); ctx.stroke(); return canvas;
}

export function initToolbar(dom = {}, hooks = {}) {
  css();
  const root = dom.toolbar || document.getElementById('toolbar');
  if (!root) return { destroy() {} };
  const state = hooks.state || hooks;
  const get = (name, fallback) => typeof hooks[name] === 'function' ? hooks[name]() : state[name] ?? fallback;
  const set = (name, value) => { if (typeof hooks[`set${name[0].toUpperCase()}${name.slice(1)}`] === 'function') hooks[`set${name[0].toUpperCase()}${name.slice(1)}`](value); else state[name] = value; };
  root.innerHTML = '';
  const section = (label, className = '') => { const wrap = document.createElement('div'); wrap.className = `toolbar-block ${className}`; const title = document.createElement('div'); title.className = 'section-label'; title.textContent = label; wrap.append(title); root.append(wrap); return wrap; };
  const parts = section('Forge parts'); const grid = document.createElement('div'); grid.className = 'part-grid'; parts.append(grid);
  const partButtons = new Map();
  PART_DEFS.forEach((def) => { const button = document.createElement('button'); button.className = 'part-button'; button.title = def.description; button.append(icon(def, get('material', 'wood'))); const label = document.createElement('b'); label.textContent = def.label; const key = document.createElement('small'); key.textContent = def.hotkey; button.append(label, key); button.onclick = () => { set('part', def.id); hooks.onPart?.(def.id); update(); }; grid.append(button); partButtons.set(def.id, button); });
  const materials = section('Materials'); const materialGrid = document.createElement('div'); materialGrid.className = 'tool-grid'; materials.append(materialGrid); const materialButtons = new Map();
  Object.entries(MATERIALS).forEach(([id, mat]) => { const button = document.createElement('button'); button.className = 'material-button'; const swatch = document.createElement('span'); swatch.className = 'swatch'; swatch.style.background = mat.fillColor; swatch.style.borderColor = mat.strokeColor; button.append(swatch, document.createTextNode(mat.label)); button.onclick = () => { set('material', id); hooks.onMaterial?.(id); update(); }; materialGrid.append(button); materialButtons.set(id, button); });
  const tools = section('Tools'); const toolGrid = document.createElement('div'); toolGrid.className = 'toolbar-actions'; tools.append(toolGrid); const toolButtons = new Map();
  ['select', 'place', 'drag', 'rotate', 'delete', 'explode'].forEach((id) => { const button = document.createElement('button'); button.className = 'tool'; button.innerHTML = `<b>${TOOL_LABELS[id]}</b><small>${TOOL_KEYS[id]}</small>`; button.onclick = () => { set('tool', id); hooks.onTool?.(id); update(); }; toolGrid.append(button); toolButtons.set(id, button); });
  const forces = section('Forces');
  const slider = (label, id, min, max, step, value, onInput) => { const row = document.createElement('label'); row.className = 'range-row'; const head = document.createElement('div'); head.className = 'range-head'; const name = document.createElement('span'); name.textContent = label; const output = document.createElement('strong'); head.append(name, output); const input = document.createElement('input'); input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value; input.oninput = () => { onInput(Number(input.value)); output.textContent = input.value; }; row.append(head, input); forces.append(row); output.textContent = value; return input; };
  const gravity = slider('Gravity', 'gravity', -2, 2, .1, get('gravity', 1), (value) => { hooks.onGravity?.(value); state.gravity = value; });
  const wind = slider('Wind', 'wind', -2, 2, .1, get('wind', 0), (value) => { hooks.onWind?.(value); state.wind = value; });
  const footer = document.createElement('div'); footer.className = 'toolbar-footer'; root.append(footer); const slow = document.createElement('button'); slow.id = 'btn-slowmo'; slow.textContent = 'Slow motion'; slow.onclick = () => { const active = slow.classList.toggle('active'); hooks.onSlowmo?.(active); }; const pause = document.createElement('button'); pause.id = 'btn-pause'; pause.textContent = 'Pause'; pause.onclick = () => { hooks.onPause?.(); pause.textContent = get('paused', false) ? 'Resume' : 'Pause'; }; const clear = document.createElement('button'); clear.id = 'btn-clear'; clear.textContent = 'Clear all'; clear.onclick = () => { if (globalThis.confirm?.('Clear all parts?')) hooks.onClear?.(); }; const count = document.createElement('div'); count.className = 'parts-count'; footer.append(slow, pause, clear, count);
  function update() { const part = get('part', PART_DEFS[0].id), material = get('material', 'wood'), tool = get('tool', 'place'); partButtons.forEach((b, id) => b.classList.toggle('active', id === part)); materialButtons.forEach((b, id) => b.classList.toggle('active', id === material)); toolButtons.forEach((b, id) => b.classList.toggle('active', id === tool)); count.textContent = `${get('partsCount', get('partCount', 0))} parts`; gravity.value = get('gravity', gravity.value); wind.value = get('wind', wind.value); }
  const keydown = (event) => { if (event.target.matches?.('input, textarea, select')) return; const key = event.key.toUpperCase(); const part = PART_DEFS.find((def) => def.hotkey === key); if (part) { set('part', part.id); hooks.onPart?.(part.id); update(); } else { const tool = Object.keys(TOOL_KEYS).find((id) => TOOL_KEYS[id] === key); if (tool) { set('tool', tool); hooks.onTool?.(tool); update(); } } };
  document.addEventListener('keydown', keydown); update();
  return { update, destroy() { document.removeEventListener('keydown', keydown); } };
}
