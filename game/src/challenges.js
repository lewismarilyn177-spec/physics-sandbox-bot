const GOALS = {
  'scaffold-tower': { text: 'Displace 8 pieces of the Countess\' Folly.', target: 8, scoreTag: 'tower' },
  'plank-bridge': { text: 'Send the boulder across the bridge and keep 5 spans standing.', target: 5, scoreTag: 'bridge' },
  catapult: { text: 'Knock 3 stone target boxes off the platform.', target: 3, scoreTag: 'catapult-target' },
  'roller-car': { text: 'Drive the roller car to the finish flag.', target: 1, scoreTag: 'car-obstacle' },
  'domino-run': { text: 'Topple the final tower with the domino chain.', target: 3, scoreTag: 'domino-tower' }
};

function css() {
  if (document.getElementById('tumbleforge-challenge-css')) return;
  const style = document.createElement('style'); style.id = 'tumbleforge-challenge-css'; style.textContent = `
    #challenge .challenge-progress { margin-top:8px; color:#5bd6e5; font-size:11px; font-variant-numeric:tabular-nums; }
    #challenge .challenge-stars { color:#ffd070; letter-spacing:3px; font-size:17px; }
    #challenge .demolish-button { width:100%; margin-top:12px; padding:10px; background:#b8424b; border-color:#f17870; }
    #challenge-result { position:fixed; z-index:8; top:19%; left:50%; transform:translateX(-50%); padding:18px 30px; border:1px solid #ffd070; border-radius:14px; background:rgba(21,29,34,.95); color:#ffd070; text-align:center; box-shadow:0 12px 40px #0008; pointer-events:none; animation:tumbleforge-result 3.2s ease both; }
    #challenge-result strong { display:block; color:#e8edf0; font-size:24px; }
    .tumbleforge-confetti { position:fixed; z-index:9; width:7px; height:13px; pointer-events:none; animation:tumbleforge-confetti 1.5s ease-out forwards; }
    @keyframes tumbleforge-result { 0%,100%{opacity:0; transform:translate(-50%,-12px)} 12%,80%{opacity:1; transform:translate(-50%,0)} }
    @keyframes tumbleforge-confetti { to { transform:translate(var(--dx),var(--dy)) rotate(600deg); opacity:0; } }
  `; document.head.appendChild(style);
}

function storageKey(id) { return `tumbleforge.best.${id}`; }

export function initChallenges(world, parts, hooks = {}) {
  if (typeof document === 'undefined') return { setPreset() {}, update() {}, destroy() {} };
  css();
  const panel = hooks.panel || document.getElementById('challenge');
  if (!panel) return { setPreset() {}, update() {}, destroy() {} };
  const state = { id: hooks.presetId || 'scaffold-tower', started: 0, progress: 0, score: 0, complete: false, initial: new Map(), displaced: new Set(), hits: new Set() };
  let priorEvent = world.onEvent;
  let collisionHandler;
  const goal = () => GOALS[state.id] || GOALS['scaffold-tower'];
  const entries = () => world.registry || [];
  const currentBodies = () => entries().map((entry) => entry.body || entry);
  const value = (body) => body.presetTag || body.part?.id;
  const render = () => {
    const g = goal(); const best = Number(localStorage.getItem(storageKey(state.id)) || 0); panel.innerHTML = `<div class="challenge-title"><span>${hooks.label || 'Demolish mode'}</span><span>${state.complete ? 'DONE' : 'LIVE'}</span></div><div class="challenge-copy">${g.text}</div><div class="challenge-progress">Progress ${Math.min(state.progress, g.target)} / ${g.target} · Score ${state.score}${best ? ` · Best ${best}` : ''}</div><div class="meter"><span style="width:${Math.min(100, state.progress / g.target * 100)}%"></span></div><button class="demolish-button" type="button">Demolish!</button>`;
    panel.querySelector('.demolish-button').onclick = () => currentBodies().forEach((body) => { if (body.part?.id === 'bomb' || body.part?.id === 'thruster') parts.ignite(body); });
  };
  const finish = () => { if (state.complete) return; state.complete = true; const stars = state.score >= goal().target * 2 ? 3 : state.score >= goal().target ? 2 : 1; const prior = Number(localStorage.getItem(storageKey(state.id)) || 0); if (stars > prior) localStorage.setItem(storageKey(state.id), String(stars)); const banner = document.createElement('div'); banner.id = 'challenge-result'; banner.innerHTML = `<div class="challenge-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><strong>Contraption conquered!</strong>Best run: ${stars} stars`; document.body.appendChild(banner); setTimeout(() => banner.remove(), 3400); for (let i = 0; i < 32; i += 1) { const bit = document.createElement('i'); bit.className = 'tumbleforge-confetti'; bit.style.left = '50%'; bit.style.top = '24%'; bit.style.background = ['#ffd070', '#5bd6e5', '#f17870', '#e8edf0'][i % 4]; bit.style.setProperty('--dx', `${(Math.random() - .5) * 460}px`); bit.style.setProperty('--dy', `${80 + Math.random() * 260}px`); document.body.appendChild(bit); setTimeout(() => bit.remove(), 1700); } render(); hooks.onComplete?.({ id: state.id, stars, score: state.score }); };
  const update = () => { if (!state.started || state.complete) return; for (const body of currentBodies()) { const start = state.initial.get(body); if (!start) { state.initial.set(body, { x: body.position.x, y: body.position.y }); continue; } if (Math.hypot(body.position.x - start.x, body.position.y - start.y) > 28 && !state.displaced.has(body)) { state.displaced.add(body); state.score += 1; if (value(body) === goal().scoreTag || state.id === 'scaffold-tower') state.progress += 1; } if (state.id === 'roller-car' && value(body) === 'car-chassis' && body.position.x > (world.canvas?.clientWidth || 900) * .78) { state.progress = 1; state.score += 1; } } if (state.id === 'plank-bridge') { const standing = currentBodies().filter((body) => value(body) === 'bridge' && Math.abs(body.angle) < .55).length; state.progress = Math.min(goal().target, standing); } if (state.id === 'domino-run') state.progress = Math.min(goal().target, currentBodies().filter((body) => value(body) === 'domino-tower' && Math.abs(body.angle) > .35).length); render(); if (state.progress >= goal().target) finish(); };
  world.onEvent = (type, data) => { priorEvent?.(type, data); if (type === 'explode') state.score += 2; update(); };
  if (globalThis.Matter?.Events && world.engine) { collisionHandler = ({ pairs = [] }) => { for (const pair of pairs) { const hit = [pair.bodyA, pair.bodyB]; if (hit.some((body) => value(body) === goal().scoreTag)) hit.filter((body) => value(body) === goal().scoreTag).forEach((body) => state.hits.add(body)); } update(); }; globalThis.Matter.Events.on(world.engine, 'collisionStart', collisionHandler); }
  const timer = globalThis.setInterval(update, 180);
  const setPreset = (id, label) => { state.id = GOALS[id] ? id : 'scaffold-tower'; state.started = Date.now(); state.progress = 0; state.score = 0; state.complete = false; state.initial = new Map(); state.displaced = new Set(); state.hits = new Set(); hooks.label = label || hooks.label || 'Demolish mode'; render(); };
  setPreset(state.id, hooks.label); return { setPreset, update, getState: () => ({ ...state }), destroy() { clearInterval(timer); world.onEvent = priorEvent; if (collisionHandler) globalThis.Matter.Events.off(world.engine, 'collisionStart', collisionHandler); } };
}

export { GOALS };
