import { GRID_SIZE, PART_DEFS } from './constants.js';
import { createPartFactory } from './parts.js';

const TAU = Math.PI * 2;

function pointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function snap(value, size = GRID_SIZE) { return Math.round(value / size) * size; }
function snapAngle(angle, free) { return free ? angle : Math.round(angle / (Math.PI / 12)) * (Math.PI / 12); }

export function initInput(canvas, world, state = {}) {
  if (!canvas || !world) return { destroy() {} };
  const Matter = globalThis.Matter;
  if (!Matter) throw new Error('Matter.js must be loaded before place.js');
  const { Bodies, Body, Composite, Query, Mouse, MouseConstraint } = Matter;
  const factory = state.factory || state.partFactory || createPartFactory(world);
  const overlay = document.createElement('canvas'); overlay.className = 'placement-ghost'; overlay.width = canvas.width; overlay.height = canvas.height;
  Object.assign(overlay.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2' });
  canvas.parentElement?.appendChild(overlay);
  const ghostContext = overlay.getContext('2d'); const undo = []; const redo = []; let start = null; let current = null; let rotating = null; let dragConstraint = null; let lastBlast = 0;
  const value = (name, fallback) => typeof state[`get${name[0].toUpperCase()}${name.slice(1)}`] === 'function' ? state[`get${name[0].toUpperCase()}${name.slice(1)}`]() : state[name] ?? fallback;
  const set = (name, next) => { if (typeof state[`set${name[0].toUpperCase()}${name.slice(1)}`] === 'function') state[`set${name[0].toUpperCase()}${name.slice(1)}`](next); else state[name] = next; };
  const definition = () => PART_DEFS.find((part) => part.id === value('part', 'plank')) || PART_DEFS[0];
  const tool = () => value('tool', 'place');
  const material = () => value('material', 'wood');
  const count = () => set('partsCount', (world.registry || []).length);
  const remember = (body) => { if (!body) return; undo.push({ body, id: body.part?.id, material: body.part?.meta?.material || material(), position: { ...body.position }, angle: body.angle, velocity: { ...body.velocity }, options: { body: { angle: body.angle } } }); redo.length = 0; };
  const restore = (item) => { const body = factory.create(item.id, item.position.x, item.position.y, item.material, item.options); Body.setAngle(body, item.angle || 0); Body.setVelocity(body, item.velocity || { x: 0, y: 0 }); return body; };
  function bodyAt(point) { return Query.point((world.registry || []).map((entry) => entry.body || entry), point).find((body) => !body.isStatic); }
  function clearGhost() { ghostContext.clearRect(0, 0, overlay.width, overlay.height); }
  function drawGhost(point) {
    clearGhost(); if (!start || tool() !== 'place') return; const def = definition(); const dx = point.x - start.x; const dy = point.y - start.y; const length = Math.max(8, Math.hypot(dx, dy)); const angle = snapAngle(Math.atan2(dy, dx), current?.shiftKey); const cx = (start.x + point.x) / 2; const cy = (start.y + point.y) / 2; const width = def.radius ? Math.max(def.radius * 2, length) : def.id === 'plank' || def.id === 'box' ? Math.max(def.id === 'box' ? def.width : 10, length) : def.width; const height = def.radius ? width : def.height;
    ghostContext.save(); ghostContext.translate(snap(cx), snap(cy)); ghostContext.rotate(angle); ghostContext.fillStyle = 'rgba(91,214,229,.13)'; ghostContext.strokeStyle = '#5bd6e5'; ghostContext.setLineDash([7, 5]); ghostContext.lineWidth = 2; ghostContext.beginPath(); if (def.radius) ghostContext.arc(0, 0, Math.max(6, width / 2), 0, TAU); else ghostContext.roundRect(-width / 2, -height / 2, width, height, 6); ghostContext.fill(); ghostContext.stroke(); ghostContext.restore();
  }
  function place(point) {
    const def = definition(); const dx = point.x - start.x; const dy = point.y - start.y; const distance = Math.hypot(dx, dy); const angle = snapAngle(Math.atan2(dy, dx), current?.shiftKey); const x = snap(start.x); const y = snap(start.y); let body;
    if (def.id === 'ball' || def.id === 'wheel' || def.id === 'bomb' || def.id === 'balloon' || def.id === 'pin') { const radius = def.id === 'ball' && distance > 8 ? Math.max(8, distance) : def.radius; body = factory.create(def.id, x, y, material(), { radius }); } else { const width = (def.id === 'plank' || def.id === 'box') && distance > 10 ? Math.max(10, distance) : def.width; body = factory.create(def.id, x, y, material()); Body.scale(body, width / def.width, 1); Body.setAngle(body, angle); }
    remember(body); count(); state.audio?.play?.('place'); state.onPlace?.(body); return body;
  }
  function remove(body) { if (!body) return; remember(body); world.removeBody(body); world.onEvent?.('pop', { x: body.position.x, y: body.position.y, power: 0 }); count(); state.onDelete?.(body); }
  function blast(point) { const now = Date.now(); if (now - lastBlast < 850) return; lastBlast = now; for (const entry of world.registry || []) { const body = entry.body || entry; if (body.isStatic) continue; const dx = body.position.x - point.x; const dy = body.position.y - point.y; const distance = Math.max(20, Math.hypot(dx, dy)); if (distance < 210) Body.applyForce(body, body.position, { x: dx / distance * 0.0012 * Math.max(0, 1 - distance / 210) * body.mass, y: dy / distance * 0.0012 * Math.max(0, 1 - distance / 210) * body.mass }); } world.onEvent?.('explode', { ...point, power: .0012 }); }
  function onDown(event) { if (event.button === 2) { event.preventDefault(); remove(bodyAt(pointFromEvent(canvas, event))); return; } if (event.button !== 0) return; const point = pointFromEvent(canvas, event); current = event; if (tool() === 'place') { start = point; drawGhost(point); } else if (tool() === 'delete') remove(bodyAt(point)); else if (tool() === 'rotate') { rotating = bodyAt(point); if (rotating) Body.setAngle(rotating, snapAngle(rotating.angle + Math.PI / 12, event.shiftKey)); } else if (tool() === 'explode') { const body = bodyAt(point); if (body?.part?.id === 'bomb' || body?.part?.id === 'thruster') factory.ignite(body); else blast(point); } else if (tool() === 'select') set('selectedBody', bodyAt(point)); }
  function onMove(event) { current = event; const point = pointFromEvent(canvas, event); if (tool() === 'place' && start) drawGhost(point); if (tool() === 'rotate' && rotating) Body.setAngle(rotating, snapAngle(Math.atan2(point.y - rotating.position.y, point.x - rotating.position.x), event.shiftKey)); }
  function onUp(event) { if (tool() === 'place' && start) place(pointFromEvent(canvas, event)); start = null; rotating = null; current = null; clearGhost(); }
  function undoAction() { const item = undo.pop(); if (!item) return; world.removeBody(item.body); redo.push(item); restore(item); count(); }
  function redoAction() { const item = redo.pop(); if (!item) return; const body = restore(item); undo.push({ ...item, body }); count(); }
  const mouse = Mouse.create(canvas); dragConstraint = MouseConstraint.create(world.engine, { mouse, constraint: { stiffness: .18, damping: .12, render: { visible: false } } }); world.dragConstraint = dragConstraint; Composite.add(world.world, dragConstraint);
  const down = (event) => { if (tool() === 'drag') return; onDown(event); }; const move = (event) => { if (tool() === 'drag') return; onMove(event); }; const up = (event) => { if (tool() === 'drag') return; onUp(event); };
  canvas.addEventListener('mousedown', down); canvas.addEventListener('mousemove', move); canvas.addEventListener('mouseup', up); canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  const keydown = (event) => { if (event.key === 'Escape') { start = null; rotating = null; set('selectedBody', null); clearGhost(); } if (event.ctrlKey && event.key.toLowerCase() === 'z') { event.preventDefault(); undoAction(); } if (event.ctrlKey && event.key.toLowerCase() === 'y') { event.preventDefault(); redoAction(); } };
  document.addEventListener('keydown', keydown);
  return { undo: undoAction, redo: redoAction, destroy() { canvas.removeEventListener('mousedown', down); canvas.removeEventListener('mousemove', move); canvas.removeEventListener('mouseup', up); document.removeEventListener('keydown', keydown); Composite.remove(world.world, dragConstraint); overlay.remove(); } };
}
