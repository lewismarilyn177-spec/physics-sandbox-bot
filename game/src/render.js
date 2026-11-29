import { CANVAS, MATERIALS } from './constants.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const particles = [];
  const history = new WeakMap();
  let width = 1;
  let height = 1;
  let dpr = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width || canvas.clientWidth || 800);
    height = Math.max(1, rect.height || canvas.clientHeight || 600);
    dpr = globalThis.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height, dpr };
  }

  function event(type, data) {
    if (type === 'explode' || type === 'pop') {
      const count = type === 'explode' ? 28 : 12;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * TAU;
        const speed = 0.7 + Math.random() * (type === 'explode' ? 4 : 2);
        particles.push({ x: data.x, y: data.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: type === 'explode' ? '#ffc15a' : '#e9f8f3' });
      }
    }
  }
  const priorEvent = world?.onEvent;
  if (world) world.onEvent = (type, data) => { priorEvent?.(type, data); event(type, data); };

  function drawBackground() {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, CANVAS.backgroundTop);
    gradient.addColorStop(1, CANVAS.backgroundBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = CANVAS.grid;
    context.lineWidth = 1;
    const grid = 32;
    for (let x = 0; x < width; x += grid) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke(); }
    for (let y = 0; y < height; y += grid) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }
    const floor = height * 0.86;
    context.fillStyle = 'rgba(12, 22, 26, .88)'; context.fillRect(0, floor, width, height - floor);
    context.strokeStyle = 'rgba(120, 174, 174, .16)';
    for (let x = -height; x < width; x += 18) { context.beginPath(); context.moveTo(x, height); context.lineTo(x + height * 0.18, floor); context.stroke(); }
  }

  function materialStyle(name) {
    return MATERIALS[name] || MATERIALS.wood;
  }

  function drawBody(entry) {
    const body = entry.body || entry;
    const part = body.part || entry.part || {};
    const meta = part.meta || body.plugin?.meta || entry.meta || {};
    const style = materialStyle(meta.material);
    const p = body.position;
    const speed = Math.hypot(body.velocity?.x || 0, body.velocity?.y || 0);
    const old = history.get(body) || { x: p.x, y: p.y };
    history.set(body, { x: p.x, y: p.y });
    if (speed > 5) {
      context.strokeStyle = `${style.strokeColor}55`; context.lineWidth = Math.min(8, speed / 3); context.beginPath(); context.moveTo(p.x, p.y); context.lineTo(p.x - (p.x - old.x) * 3, p.y - (p.y - old.y) * 3); context.stroke();
    }
    const pulse = Math.min(0.08, speed * 0.003); const asleep = body.isSleeping;
    context.save(); context.translate(p.x, p.y); context.rotate(body.angle || 0); context.scale(1 + pulse, 1 - pulse * 0.65); context.globalAlpha = asleep ? 0.72 : 1;
    context.fillStyle = style.fillColor; context.strokeStyle = style.strokeColor; context.lineWidth = meta.kind === 'rubber' ? 4 : 2;
    const vertices = body.vertices || [];
    if (meta.kind === 'ball' || meta.kind === 'wheel' || meta.kind === 'bomb' || meta.kind === 'balloon' || meta.kind === 'pin') {
      const radius = Math.max(...vertices.map((v) => Math.hypot(v.x - p.x, v.y - p.y)), 8); context.beginPath(); context.arc(0, 0, radius, 0, TAU); context.fill(); context.stroke();
    } else { context.beginPath(); context.roundRect(-body.bounds.max.x + p.x, -body.bounds.max.y + p.y, body.bounds.max.x - body.bounds.min.x, body.bounds.max.y - body.bounds.min.y, 7); context.fill(); context.stroke(); }
    if (meta.material === 'wood') { context.strokeStyle = 'rgba(72,39,21,.35)'; context.lineWidth = 1; for (let i = -40; i < 50; i += 13) { context.beginPath(); context.moveTo(i, -8); context.quadraticCurveTo(i + 7, 0, i, 8); context.stroke(); } }
    if (meta.material === 'stone') { context.fillStyle = 'rgba(220,235,235,.22)'; for (let i = 0; i < 8; i += 1) { context.beginPath(); context.arc(Math.sin(i * 4) * 18, Math.cos(i * 7) * 15, 1.5, 0, TAU); context.fill(); } }
    if (meta.material === 'metal') { const shine = context.createLinearGradient(-30, -20, 30, 20); shine.addColorStop(0, 'transparent'); shine.addColorStop(.5, 'rgba(220,255,255,.35)'); shine.addColorStop(.7, 'transparent'); context.fillStyle = shine; context.fillRect(-40, -40, 80, 80); }
    if (meta.material === 'ice') { context.strokeStyle = '#e5ffff'; context.beginPath(); context.moveTo(-body.bounds.max.x + p.x, -body.bounds.max.y + p.y); context.lineTo(body.bounds.max.x - p.x, body.bounds.min.y - p.y); context.stroke(); }
    context.restore();
    if (part.thrust && part.ignitedUntil > Date.now()) { context.save(); context.translate(p.x, p.y); context.rotate(body.angle || 0); context.fillStyle = '#ffb84d'; context.beginPath(); context.moveTo(-13, 29); context.lineTo(0, 67 + Math.random() * 10); context.lineTo(13, 29); context.fill(); context.fillStyle = '#fff2a3'; context.beginPath(); context.moveTo(-5, 30); context.lineTo(0, 56); context.lineTo(5, 30); context.fill(); context.restore(); }
    if (meta.kind === 'bomb' && part.ignited) { context.strokeStyle = '#ffd36a'; context.beginPath(); context.moveTo(p.x, p.y - 18); context.quadraticCurveTo(p.x + 8, p.y - 29, p.x + 3, p.y - 39); context.stroke(); context.fillStyle = '#fff5b0'; context.beginPath(); context.arc(p.x + 3, p.y - 40, 3 + Math.random() * 2, 0, TAU); context.fill(); }
    if (meta.kind === 'balloon') { context.strokeStyle = 'rgba(225,245,240,.75)'; context.beginPath(); context.moveTo(p.x, p.y + 25); context.quadraticCurveTo(p.x + 5, p.y + 47, p.x - 3, p.y + 58); context.stroke(); }
    if (meta.kind === 'wheel') { context.fillStyle = '#d7e9e7'; context.strokeStyle = '#26363b'; context.lineWidth = 2; context.beginPath(); context.arc(p.x, p.y, 7, 0, TAU); context.fill(); context.stroke(); }
    if (meta.kind === 'pin') { context.fillStyle = '#d7e9e7'; context.beginPath(); context.arc(p.x, p.y, 4, 0, TAU); context.fill(); }
    const ground = height * 0.86; if (p.y < ground + 90) { context.fillStyle = 'rgba(0,0,0,.22)'; context.beginPath(); context.ellipse(p.x, ground + 2, Math.min(42, Math.max(8, body.bounds.max.x - body.bounds.min.x)), 5, 0, 0, TAU); context.fill(); }
  }

  function render() {
    drawBackground();
    for (const entry of world?.registry || []) drawBody(entry);
    for (let i = particles.length - 1; i >= 0; i -= 1) { const particle = particles[i]; particle.x += particle.vx; particle.y += particle.vy; particle.vy += .05; particle.life -= .025; if (particle.life <= 0) particles.splice(i, 1); else { context.globalAlpha = particle.life; context.fillStyle = particle.color; context.beginPath(); context.arc(particle.x, particle.y, 2.5, 0, TAU); context.fill(); context.globalAlpha = 1; } }
    const drag = world?.dragConstraint; if (drag?.bodyA && drag.pointA) { context.strokeStyle = '#d8fbef'; context.lineWidth = 2; context.beginPath(); context.moveTo(drag.bodyA.position.x, drag.bodyA.position.y); context.lineTo(drag.pointA.x, drag.pointA.y); context.stroke(); }
    return canvas;
  }

  resize();
  globalThis.addEventListener?.('resize', resize);
  return { canvas, context, resize, render, destroy() { globalThis.removeEventListener?.('resize', resize); }, onEvent: event };
}
