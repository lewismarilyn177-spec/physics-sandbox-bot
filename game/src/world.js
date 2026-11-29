const MAX_DISTANCE = 100000;

export function createWorld(canvas) {
  if (!globalThis.Matter) throw new Error('Matter.js must be loaded before world.js');

  const { Engine, World, Body } = globalThis.Matter;
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = 1;
  engine.gravity.x = 0;
  const world = engine.world;
  const registry = [];
  const fixedStep = 1 / 60;
  let accumulator = 0;
  let timeScale = 1;
  let wind = 0;

  function forget(body) {
    const index = registry.findIndex((entry) => entry.body === body);
    if (index !== -1) registry.splice(index, 1);
  }

  function isInvalid(body) {
    const position = body?.position;
    return !position || !Number.isFinite(position.x) || !Number.isFinite(position.y) ||
      Math.abs(position.x) > MAX_DISTANCE || Math.abs(position.y) > MAX_DISTANCE;
  }

  function purgeEscaped() {
    for (let index = registry.length - 1; index >= 0; index -= 1) {
      const entry = registry[index];
      if (isInvalid(entry.body)) {
        World.remove(world, entry.body);
        registry.splice(index, 1);
      }
    }
  }

  function integrate(step) {
    if (wind !== 0) {
      for (const entry of registry) {
        const body = entry.body;
        if (!body.isStatic && !isInvalid(body)) Body.applyForce(body, body.position, { x: wind * body.mass * 0.00008, y: 0 });
      }
    }
    Engine.update(engine, step * 1000);
    purgeEscaped();
  }

  return {
    canvas,
    engine,
    world,
    registry,
    get timeScale() { return timeScale; },
    set timeScale(value) { timeScale = Math.max(0, Math.min(1, Number(value) || 0)); },
    get paused() { return timeScale === 0; },
    step(dt = fixedStep) {
      if (!Number.isFinite(dt) || dt <= 0 || timeScale === 0) return;
      accumulator = Math.min(accumulator + dt * timeScale, 0.25);
      while (accumulator >= fixedStep) {
        integrate(fixedStep);
        accumulator -= fixedStep;
      }
    },
    setGravity(y) { engine.gravity.y = Number.isFinite(Number(y)) ? Number(y) : engine.gravity.y; },
    setWind(x) { wind = Number.isFinite(Number(x)) ? Number(x) : wind; },
    addBody(body, part = {}) {
      if (!body) return null;
      World.add(world, body);
      const entry = { body, ...part };
      registry.push(entry);
      return entry;
    },
    removeBody(bodyOrEntry) {
      const body = bodyOrEntry?.body || bodyOrEntry;
      if (!body) return;
      World.remove(world, body);
      forget(body);
    },
    clearDynamic() {
      for (let index = registry.length - 1; index >= 0; index -= 1) {
        const entry = registry[index];
        if (!entry.body.isStatic) {
          World.remove(world, entry.body);
          registry.splice(index, 1);
        }
      }
    },
    pause() { timeScale = 0; },
    resume() { timeScale = 1; },
    slowMotion() { timeScale = 0.25; },
    normalSpeed() { timeScale = 1; }
  };
}
