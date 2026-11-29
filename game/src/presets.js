const size = (world) => {
  const canvas = world?.canvas;
  return {
    width: canvas?.clientWidth || canvas?.width || 1100,
    height: canvas?.clientHeight || canvas?.height || 700
  };
};

function body(parts, id, x, y, material = 'wood', options = {}, tag) {
  const result = parts.create(id, x, y, material, options);
  if (tag) result.presetTag = tag;
  return result;
}

function brace(world, parts, x, y, tag, options = {}) {
  const pin = body(parts, 'pin', x, y, 'metal', options, tag);
  const Matter = globalThis.Matter;
  if (Matter?.Constraint && options.anchor) {
    const constraint = Matter.Constraint.create({
      bodyA: pin,
      bodyB: options.anchor,
      pointB: options.pointB || { x: 0, y: 0 },
      length: options.length ?? 0,
      stiffness: options.stiffness ?? 0.92,
      damping: options.damping ?? 0.08
    });
    Matter.World.add(world.world, constraint);
    pin.presetConstraint = constraint;
  }
  return pin;
}

function connect(world, a, b, pointA = { x: 0, y: 0 }, pointB = { x: 0, y: 0 }, stiffness = 0.86) {
  const Constraint = globalThis.Matter?.Constraint;
  if (!Constraint || !a || !b) return null;
  const joint = Constraint.create({ bodyA: a, bodyB: b, pointA, pointB, length: 0, stiffness, damping: 0.08 });
  globalThis.Matter.World.add(world.world, joint);
  return joint;
}

function floorY(world) { return size(world).height * 0.86; }

function scaffoldTower(world, parts) {
  const { width, height } = size(world); const ground = floorY(world); const x = width * .28;
  const boxes = [];
  for (let row = 0; row < 5; row += 1) {
    const y = ground - 30 - row * 53;
    const offset = row % 2 ? 24 : -18;
    boxes.push(body(parts, 'box', x + offset, y, 'wood', { hp: 70 }, 'tower'));
    body(parts, 'plank', x - 66 + offset, y + 22, 'wood', { body: { angle: row % 2 ? -.035 : .035 } }, 'tower');
    body(parts, 'plank', x + 66 + offset, y - 23, 'wood', { body: { angle: row % 2 ? .06 : -.06 } }, 'tower');
    brace(world, parts, x + offset - 24, y + 22, 'tower', { anchor: boxes[boxes.length - 1], pointB: { x: -18, y: 18 } });
    brace(world, parts, x + offset + 24, y - 22, 'tower', { anchor: boxes[boxes.length - 1], pointB: { x: 18, y: -18 } });
  }
  body(parts, 'box', x + 34, ground - 322, 'stone', { hp: 90 }, 'tower');
  return "The Countess' Folly awaits a polite little shove.";
}

function plankBridge(world, parts) {
  const { width, height } = size(world); const ground = floorY(world); const y = ground - 145;
  const start = width * .31; const segment = width * .09;
  for (let i = 0; i < 7; i += 1) {
    const plank = body(parts, 'plank', start + i * segment, y + Math.sin(i * .9) * 5, 'wood', { body: { angle: i === 0 ? -.04 : i === 6 ? .05 : 0 } }, 'bridge');
    brace(world, parts, plank.position.x, plank.position.y, 'bridge', { anchor: plank, pointB: { x: 0, y: 0 }, stiffness: .98 });
  }
  body(parts, 'box', start - 88, ground - 40, 'stone', { hp: 140 }, 'bridge-ledge');
  body(parts, 'box', start + 7 * segment + 78, ground - 40, 'stone', { hp: 140 }, 'bridge-ledge');
  body(parts, 'ball', start - 138, ground - 102, 'stone', { body: { restitution: .5 }, hp: 160 }, 'bridge-boulder');
  body(parts, 'plank', start - 163, ground - 151, 'wood', { body: { angle: -.15 } }, 'bridge-ledge');
  return 'The Marquise\'s Seven Span: let the boulder judge the joinery.';
}

function catapult(world, parts) {
  const { width, height } = size(world); const ground = floorY(world); const x = width * .28;
  const base = body(parts, 'box', x, ground - 34, 'stone', { hp: 180 }, 'catapult-base');
  const lever = body(parts, 'plank', x + 95, ground - 104, 'wood', { body: { angle: -.16 }, hp: 120 }, 'catapult-lever');
  const pivot = brace(world, parts, x + 18, ground - 103, 'catapult-pivot', { anchor: lever, pointB: { x: -58, y: 0 }, stiffness: .97 });
  connect(world, base, pivot, { x: 0, y: -18 }, { x: 0, y: 0 }, .9);
  body(parts, 'box', x - 14, ground - 91, 'stone', { hp: 190 }, 'catapult-counterweight');
  body(parts, 'ball', x + 161, ground - 137, 'stone', { body: { restitution: .42 }, hp: 200 }, 'catapult-projectile');
  const wallX = width * .72;
  for (let row = 0; row < 3; row += 1) for (let col = 0; col < 3; col += 1) {
    body(parts, 'box', wallX + (col - 1) * 50 + (row % 2) * 24, ground - 32 - row * 52, 'stone', { hp: 65 }, 'catapult-target');
  }
  body(parts, 'plank', wallX, ground - 12, 'stone', { body: { isStatic: true }, hp: Infinity }, 'target-platform');
  return "Baron Brass' Courtesy: three targets, one very rude invitation.";
}

function rollerCar(world, parts) {
  const { width, height } = size(world); const ground = floorY(world); const x = width * .24; const y = ground - 105;
  const chassis = body(parts, 'box', x, y, 'metal', { hp: 170 }, 'car-chassis');
  const wheels = [body(parts, 'wheel', x - 54, y + 42, 'rubber', { hp: 100 }, 'car-wheel'), body(parts, 'wheel', x + 54, y + 42, 'rubber', { hp: 100 }, 'car-wheel')];
  for (const wheel of wheels) { const axle = brace(world, parts, wheel.position.x, wheel.position.y, 'car-axle', { anchor: chassis, stiffness: .99 }); wheel.part.axle = axle.position; connect(world, chassis, wheel, { x: wheel.position.x - chassis.position.x, y: wheel.position.y - chassis.position.y }, { x: 0, y: 0 }, .88); }
  body(parts, 'thruster', x - 87, y, 'metal', { thrust: .0015, thrustVector: { x: -1, y: 0 } }, 'car-thruster');
  for (let i = 0; i < 4; i += 1) body(parts, 'box', width * .72 + i * 50, ground - 35 - (i % 2) * 48, 'stone', { hp: 75 }, 'car-obstacle');
  body(parts, 'plank', width * .84, ground - 125, 'metal', { body: { isStatic: true } }, 'finish-flag');
  return "Duke Rollington's Last Excuse: ignite the rear and reach the saffron flag.";
}

function dominoRun(world, parts) {
  const { width, height } = size(world); const ground = floorY(world); const start = width * .18;
  for (let i = 0; i < 13; i += 1) {
    const x = start + i * 42; const ramp = i > 4 ? -(i - 4) * 7 : 0;
    body(parts, 'box', x, ground - 25 + ramp, 'wood', { body: { angle: i % 2 ? -.08 : .08 }, hp: 35 }, 'domino');
  }
  for (let i = 0; i < 3; i += 1) body(parts, 'plank', start + 190 + i * 62, ground - 70 - i * 35, 'wood', { body: { angle: -.18 } }, 'domino-ramp');
  body(parts, 'bomb', start + 570, ground - 111, 'metal', { fuseMs: 1500, explosionPower: .001 }, 'domino-bomb');
  for (let row = 0; row < 4; row += 1) for (let col = 0; col < 3; col += 1) body(parts, 'box', width * .82 + (col - 1) * 50, ground - 33 - row * 50, 'stone', { hp: 65 }, 'domino-tower');
  return "Lady Tumble's Grand Procession: every little fall has a final encore.";
}

export const PRESETS = [
  { id: 'scaffold-tower', label: 'Scaffold Tower', build: scaffoldTower },
  { id: 'plank-bridge', label: 'Plank Bridge', build: plankBridge },
  { id: 'catapult', label: 'Catapult', build: catapult },
  { id: 'roller-car', label: 'Roller Car', build: rollerCar },
  { id: 'domino-run', label: 'Domino Run', build: dominoRun }
];

export function getPreset(id) { return PRESETS.find((preset) => preset.id === id) || PRESETS[0]; }
