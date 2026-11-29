const TAU = Math.PI * 2;

export function initEffects(canvas, world) {
  const ctx = canvas?.getContext?.('2d');
  const particles = [], pool = [], popups = [], popupPool = [];
  let shake = 0;
  const take = () => pool.pop() || {};
  const release = (p) => { p.life = 0; pool.push(p); };
  const particle = (x, y, vx, vy, life, color, size, type = 'spark') => {
    const p = take(); Object.assign(p, { x, y, vx, vy, life, max: life, color, size, type, gravity: type === 'smoke' ? -.01 : .055 }); particles.push(p);
  };
  const burst = (x, y, power = .001) => {
    const n = Math.min(90, 28 + Math.round(power * 30000));
    for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU; const s = .7 + Math.random() * (2.5 + power * 1800); particle(x, y, Math.cos(a) * s, Math.sin(a) * s, .45 + Math.random() * .7, i % 3 ? '#ffb84d' : '#fff1a3', 1.5 + Math.random() * 3, 'spark'); }
    for (let i = 0; i < 12; i += 1) particle(x + (Math.random() - .5) * 18, y + (Math.random() - .5) * 18, (Math.random() - .5) * .6, -.2 - Math.random(), 1.1 + Math.random(), '#777b78', 8 + Math.random() * 12, 'smoke');
    shake = Math.min(18, shake + 3 + power * 3500);
  };
  const confetti = (x, y) => { for (let i = 0; i < 22; i += 1) { const a = Math.random() * TAU; particle(x, y, Math.cos(a) * (1 + Math.random() * 3), -2 - Math.random() * 3, 1.2, ['#ffd070', '#5bd6e5', '#f17870', '#e8edf0'][i % 4], 3, 'confetti'); } };
  const impact = (a, b, speed) => {
    const body = a.part ? a : b.part ? b : a; const point = { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 };
    if (speed < 5) return;
    const material = body.part?.meta?.material;
    if (material === 'wood') for (let i = 0; i < Math.min(12, Math.round(speed)); i += 1) particle(point.x, point.y, (Math.random() - .5) * speed, -Math.random() * speed, .45 + Math.random() * .4, '#c98a4b', 2, 'chip');
    if (material === 'stone' || material === 'metal') for (let i = 0; i < Math.min(10, Math.round(speed / 2)); i += 1) particle(point.x, point.y, (Math.random() - .5) * speed, -Math.random() * speed, .4 + Math.random() * .3, material === 'stone' ? '#aab8bb' : '#d8f0ef', 2, 'chip');
    if (speed > 10) { for (let i = 0; i < 5; i += 1) particle(point.x, point.y, (Math.random() - .5) * 2, -Math.random() * 2, .6, '#8d8170', 5, 'smoke'); shake = Math.min(8, shake + speed * .12); }
  };
  const prior = world?.onEvent;
  if (world) world.onEvent = (type, data) => { prior?.(type, data); if (type === 'explode') burst(data.x, data.y, data.power); if (type === 'pop') confetti(data.x, data.y); if (type === 'score') addPopup(data.x, data.y, data.text || `+${data.points || 10}`); };
  const collision = ({ pairs = [] }) => pairs.forEach(({ bodyA, bodyB }) => impact(bodyA, bodyB, Math.hypot((bodyA.velocity?.x || 0) - (bodyB.velocity?.x || 0), (bodyA.velocity?.y || 0) - (bodyB.velocity?.y || 0))));
  if (globalThis.Matter?.Events && world?.engine) globalThis.Matter.Events.on(world.engine, 'collisionStart', collision);
  function addPopup(x, y, text) { const p = popupPool.pop() || {}; Object.assign(p, { x, y, text, life: 1 }); popups.push(p); }
  function update(dt = 1 / 60) { shake *= Math.pow(.03, dt); for (let i = particles.length - 1; i >= 0; i -= 1) { const p = particles[i]; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += p.gravity * dt * 60; p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); release(p); } } for (let i = popups.length - 1; i >= 0; i -= 1) { const p = popups[i]; p.y -= dt * 28; p.life -= dt; if (p.life <= 0) { popups.splice(i, 1); popupPool.push(p); } } }
  function render() { if (!ctx) return; for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / p.max) * (p.type === 'smoke' ? .28 : 1); ctx.fillStyle = p.color; ctx.beginPath(); if (p.type === 'smoke') ctx.arc(p.x, p.y, p.size * (1.3 - p.life / p.max), 0, TAU); else ctx.fillRect(p.x, p.y, p.size, p.type === 'confetti' ? p.size * 1.8 : p.size); ctx.fill(); } for (const p of popups) { ctx.globalAlpha = p.life; ctx.fillStyle = '#ffd070'; ctx.font = 'bold 16px sans-serif'; ctx.fillText(p.text, p.x, p.y); } ctx.globalAlpha = 1; }
  return { update, render, addPopup, getShake: () => shake, destroy() { if (globalThis.Matter?.Events && world?.engine) globalThis.Matter.Events.off(world.engine, 'collisionStart', collision); } };
}
