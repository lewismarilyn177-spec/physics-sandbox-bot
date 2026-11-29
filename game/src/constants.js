export const CANVAS = {
  backgroundTop: '#101a20',
  backgroundBottom: '#070c10',
  grid: 'rgba(121, 171, 180, 0.12)',
  accent: '#f4ae4b',
  cyan: '#5bd6e5'
};

export const MATERIALS = {
  wood: { density: 0.0007, friction: 0.65, restitution: 0.18, fillColor: '#a96f3d', strokeColor: '#e0a15c', label: 'Wood' },
  stone: { density: 0.0023, friction: 0.82, restitution: 0.04, fillColor: '#667176', strokeColor: '#aab8bb', label: 'Stone' },
  metal: { density: 0.0078, friction: 0.42, restitution: 0.22, fillColor: '#52646a', strokeColor: '#b4d4d6', label: 'Metal' },
  rubber: { density: 0.0011, friction: 0.92, restitution: 0.78, fillColor: '#b8424b', strokeColor: '#f17870', label: 'Rubber' },
  ice: { density: 0.0009, friction: 0.05, restitution: 0.38, fillColor: '#78bfc9', strokeColor: '#c1f1ed', label: 'Ice' }
};

export const PART_DEFS = [
  { id: 'plank', label: 'Plank', hotkey: '1', width: 150, height: 18, description: 'A sturdy building beam.' },
  { id: 'box', label: 'Box', hotkey: '2', width: 48, height: 48, description: 'A balanced square block.' },
  { id: 'ball', label: 'Ball', hotkey: '3', radius: 22, description: 'A rolling test mass.' },
  { id: 'rod', label: 'Rod', hotkey: '4', width: 18, height: 110, description: 'A thin rigid lever.' },
  { id: 'pin', label: 'Pin', hotkey: '5', radius: 9, description: 'A fixed anchor point.' },
  { id: 'wheel', label: 'Wheel', hotkey: '6', radius: 31, description: 'A round rolling chassis.' },
  { id: 'thruster', label: 'Thruster', hotkey: '7', width: 42, height: 58, description: 'Applies a steady upward force.' },
  { id: 'bomb', label: 'Bomb', hotkey: '8', radius: 18, description: 'Explodes on activation.' },
  { id: 'balloon', label: 'Balloon', hotkey: '9', radius: 27, description: 'Lightweight lift with negative density.' }
];

export const GRID_SIZE = 32;
export const TOOL = ['select', 'place', 'drag', 'delete', 'rotate', 'explode'];
