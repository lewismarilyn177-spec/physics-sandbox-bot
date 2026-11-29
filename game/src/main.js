import { createWorld } from './world.js';
import { createPartFactory } from './parts.js';
import { createRenderer } from './render.js';
import { initInput } from './place.js';
import { getPreset } from './presets.js';
import { initChallenges } from './challenges.js';
import { initToolbar } from './toolbar.js';
import { initEffects } from './effects.js';
import { initAudio } from './audio.js';
import { initHud } from './hud.js';

const canvas = document.getElementById('cv'); const dom = { hud: document.getElementById('hud'), toolbar: document.getElementById('toolbar') }; const toolbar = document.getElementById('toolbar'), presets = document.getElementById('presets'), challengePanel = document.getElementById('challenge'), help = document.getElementById('help'), menu = document.getElementById('menu'); const world = createWorld(canvas); const factory = createPartFactory(world); const renderer = createRenderer(canvas, world); const effects = initEffects(canvas, world); const audio = initAudio();
const state = { mode: 'menu', preset: 'scaffold-tower', tool: 'place', part: 'plank', material: 'wood', gravity: 1, wind: 0, partsCount: 0, fps: 0, slowmo: false, goal: '', goalProgress: 0, score: 0, banner: '', placed: 0, explosions: 0, factory, audio };
const priorEvent = world.onEvent;
world.onEvent = (type, data) => { priorEvent?.(type, data); if (type === 'explode') { audio.play('explode'); state.explosions += 1; } if (type === 'pop') audio.play('pop'); };
const challenge = initChallenges(world, factory, { presetId: state.preset, onComplete: () => audio.play('win') });
const hud = initHud(dom, { state, onMute: () => audio.toggle(), onHelp: () => help.classList.toggle('hidden'), onClean: (on) => { toolbar.classList.toggle('hidden', on); presets.classList.toggle('hidden', on); challengePanel.classList.toggle('hidden', on); }, serialize: () => world.registry.map((e) => { const b = e.body; return { id: b.part.id, material: b.part.meta.material, x: b.position.x, y: b.position.y, angle: b.angle }; }), restore: (items) => { world.clearDynamic(); items.forEach((i) => placePart(i.id, i.material, i.x, i.y, i.angle)); } });
initToolbar(dom, { state, onGravity: (v) => { state.gravity = v; world.setGravity(v); }, onWind: (v) => { state.wind = v; world.setWind(v); }, onSlowmo: (on) => setSlowmo(on), onClear: () => world.clearDynamic() });
state.factory = factory; state.audio = audio; state.onPlace = () => { state.placed += 1; };
initInput(canvas, world, state);
function sync() { state.partsCount = world.registry.length; const c = challenge.getState(); state.goal = c.id; state.goalProgress = c.progress; state.score = c.score; hud.update(state); }
function loadPreset(id = 'scaffold-tower') { world.clearDynamic(); state.preset = id; state.banner = getPreset(id).build(world, factory) || ''; challenge.setPreset(id); state.mode = 'build'; sync(); }
function placePart(kind, material, x, y, angle = 0) { const body = factory.create(kind, x, y, material); if (globalThis.Matter?.Body) globalThis.Matter.Body.setAngle(body, angle); state.placed += 1; sync(); return body; }
function igniteAll() { world.registry.forEach((e) => { if (e.body.part?.ignite) factory.ignite(e.body); }); state.explosions += 1; }
function explodeAt(x, y) { const { Body } = globalThis.Matter || {}; const power = .0012; for (const entry of world.registry) { const body = entry.body; if (body.isStatic) continue; const dx = body.position.x - x, dy = body.position.y - y, distance = Math.max(20, Math.hypot(dx, dy)); if (distance < 220) { const strength = power * Math.max(0, 1 - distance / 220); Body?.applyForce(body, body.position, { x: dx / distance * strength * body.mass, y: dy / distance * strength * body.mass }); } } world.onEvent?.('explode', { x, y, power }); }
function setSlowmo(on) { state.slowmo = !!on; world.timeScale = state.slowmo ? .25 : 1; }
function hideUi(on) { document.body.classList.toggle('tf-clean', !!on); [toolbar, presets, challengePanel, dom.hud].forEach((el) => el?.classList.toggle('hidden', !!on)); }
function startGame() { menu.classList.add('hidden'); loadPreset('scaffold-tower'); }
document.getElementById('btn-start')?.addEventListener('click', startGame); document.getElementById('btn-help')?.addEventListener('click', () => help.classList.remove('hidden')); document.getElementById('btn-close-help')?.addEventListener('click', () => help.classList.add('hidden')); document.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => loadPreset(({ tower: 'scaffold-tower', bridge: 'plank-bridge', launch: 'catapult' })[b.dataset.preset] || b.dataset.preset)); document.querySelector('[data-action="clear"]')?.addEventListener('click', () => world.clearDynamic());
document.addEventListener('keydown', (event) => { if (event.key === ' ') { event.preventDefault(); state.slowmo ? setSlowmo(false) : world.paused ? world.resume() : world.pause(); } if (event.key.toLowerCase() === 'h') hideUi(!document.body.classList.contains('tf-clean')); if (event.key === 'Escape') help.classList.add('hidden'); });
globalThis.__tf = { world, state, loadPreset, setSlowmo, igniteAll, explodeAt, getState: () => ({ mode: state.mode, preset: state.preset, partsCount: world.registry.length, fps: state.fps, slowmo: state.slowmo, goal: state.goal, goalProgress: state.goalProgress, score: state.score, banner: state.banner }), hideUi, startGame, placePart };
let last = performance.now(), frames = 0, fpsAt = last;
function frame(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; frames += 1; if (now - fpsAt > 500) { state.fps = frames * 1000 / (now - fpsAt); frames = 0; fpsAt = now; } factory.tick(Date.now()); world.step(dt); effects.update(dt); renderer.render(); effects.render(); const shake = effects.getShake(); canvas.style.transform = shake > .05 ? `translate(${(Math.random() - .5) * shake}px, ${(Math.random() - .5) * shake}px)` : ''; sync(); requestAnimationFrame(frame); } requestAnimationFrame(frame);
