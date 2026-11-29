import { MATERIALS, PART_DEFS } from './constants.js';

const byId = new Map(PART_DEFS.map((definition) => [definition.id, definition]));

function matter() {
  if (!globalThis.Matter) throw new Error('Matter.js must be loaded before parts.js');
  return globalThis.Matter;
}

function materialOptions(materialName, overrides = {}) {
  const material = MATERIALS[materialName] || MATERIALS.wood;
  return {
    density: material.density,
    friction: material.friction,
    restitution: material.restitution,
    ...overrides
  };
}

function announce(world, type, payload) {
  if (typeof world?.onEvent === 'function') world.onEvent(type, payload);
}

function nearbyBodies(world, point, radius) {
  return (world?.registry || [])
    .map((entry) => entry.body || entry)
    .filter((body) => body && !body.isStatic && Math.hypot(body.position.x - point.x, body.position.y - point.y) < radius);
}

export class PartFactory {
  constructor(world, options = {}) {
    this.world = world;
    this.options = options;
    this.contactThreshold = options.contactThreshold ?? 7;
    const Events = globalThis.Matter?.Events;
    if (Events && world?.engine) {
      Events.on(world.engine, 'collisionStart', ({ pairs = [] }) => {
        for (const pair of pairs) {
          const a = pair.bodyA;
          const b = pair.bodyB;
          const relativeSpeed = Math.hypot((a.velocity?.x || 0) - (b.velocity?.x || 0), (a.velocity?.y || 0) - (b.velocity?.y || 0));
          for (const body of [a, b]) {
            if (body.part?.id === 'bomb' && relativeSpeed >= this.contactThreshold) this.explodeBomb(body);
            if (body.part?.id === 'balloon' && relativeSpeed >= this.contactThreshold * 0.7) this.popBalloon(body);
          }
        }
      });
    }
  }

  create(id, x = 0, y = 0, material = 'wood', options = {}) {
    const definition = byId.get(id);
    if (!definition) throw new Error(`Unknown part id: ${id}`);
    const { Bodies, Body } = matter();
    const common = materialOptions(material, options.body || {});
    let body;

    if (id === 'ball' || id === 'wheel' || id === 'bomb' || id === 'balloon' || id === 'pin') {
      body = Bodies.circle(x, y, definition.radius, common);
    } else {
      body = Bodies.rectangle(x, y, definition.width, definition.height, common);
    }

    const meta = { kind: id, material, hp: options.hp ?? (id === 'pin' ? Infinity : id === 'balloon' ? 12 : 100) };
    body.plugin = { ...(body.plugin || {}), meta };
    body.part = { id, meta };

    if (id === 'pin') Body.setStatic(body, true);
    if (id === 'rod') body.inertia = Infinity;
    if (id === 'wheel') {
      body.friction = 1.1;
      body.frictionStatic = 0.9;
      body.part.axle = { x: 0, y: 0 };
      body.part.axleRadius = 7;
    }
    if (id === 'balloon') {
      body.density = -0.00042;
      Body.setMass(body, -Math.abs(body.mass));
      body.part.stringLength = options.stringLength ?? 50;
      body.part.pop = () => this.popBalloon(body);
    }
    if (id === 'thruster') {
      body.part.thrust = options.thrust ?? 0.0009;
      body.part.thrustVector = options.thrustVector || { x: 0, y: -1 };
      body.part.ignitedUntil = 0;
      body.part.ignite = (durationMs = 800) => {
        body.part.ignitedUntil = Date.now() + durationMs;
        return body;
      };
    }
    if (id === 'bomb') {
      body.part.fuseMs = options.fuseMs ?? 2200;
      body.part.explosionPower = options.explosionPower ?? 0.00065;
      body.part.ignited = false;
      body.part.ignite = () => {
        if (!body.part.ignited) {
          body.part.ignited = true;
          body.part.fuseEndsAt = Date.now() + body.part.fuseMs;
        }
        return body;
      };
      body.part.explode = () => this.explodeBomb(body);
    }
    this.world?.addBody(body, { id, meta, part: body.part });
    return body;
  }

  ignite(body, durationMs) {
    if (body?.part?.ignite) return body.part.ignite(durationMs);
    return body;
  }

  tick(now = Date.now()) {
    for (const entry of this.world?.registry || []) {
      const body = entry.body || entry;
      if (body?.part?.id === 'bomb' && body.part.ignited && now >= body.part.fuseEndsAt) this.explodeBomb(body);
      if (body?.part?.thrust && body.part.ignitedUntil > now && !body.isStatic) {
        const { Body } = matter();
        const vector = body.part.thrustVector;
        const length = Math.hypot(vector.x, vector.y) || 1;
        Body.applyForce(body, body.position, {
          x: (Math.cos(body.angle) * vector.x - Math.sin(body.angle) * vector.y) / length * body.part.thrust,
          y: (Math.sin(body.angle) * vector.x + Math.cos(body.angle) * vector.y) / length * body.part.thrust
        });
      }
    }
  }

  explodeBomb(body, power = body?.part?.explosionPower) {
    if (!body || body.part.exploded) return;
    body.part.exploded = true;
    const { Body } = matter();
    const radius = 220;
    for (const target of nearbyBodies(this.world, body.position, radius)) {
      const dx = target.position.x - body.position.x;
      const dy = target.position.y - body.position.y;
      const distance = Math.max(12, Math.hypot(dx, dy));
      const strength = power * Math.max(0, 1 - distance / radius);
      Body.applyForce(target, target.position, { x: (dx / distance) * strength * target.mass, y: (dy / distance) * strength * target.mass });
    }
    announce(this.world, 'explode', { x: body.position.x, y: body.position.y, power });
    body.part.ignited = false;
  }

  popBalloon(body) {
    if (!body || body.part.popped) return;
    body.part.popped = true;
    body.part.meta.hp = 0;
    announce(this.world, 'pop', { x: body.position.x, y: body.position.y, power: 0.00008 });
    this.world?.removeBody(body);
  }
}

export function createPartFactory(world, options) {
  return new PartFactory(world, options);
}
