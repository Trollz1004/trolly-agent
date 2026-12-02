/**
 * Stage scenery — the 2D and 3D backdrops an infinite world renders behind
 * the character.
 *
 * A scenery is a small declarative description, not a texture or a mesh
 * bundle. The renderer turns it into either a 2D canvas layer stack or a 3D
 * scene graph, so the same world definition drives both stages.
 *
 * Every scenery is generated from the world id, so the same world always
 * produces the same landscape. The seed lets a user roll a new variant of the
 * same world without changing its identity.
 */

export type SceneryMode = '2d' | '3d';

export interface SceneryLayer {
  /** Paint order. 0 is furthest back. */
  depth: number;
  /** Layer kind the renderer knows how to draw. */
  kind: 'sky' | 'ridge' | 'haze' | 'foreground' | 'props';
  /** Hex colour for this band. */
  color: string;
  /** Vertical position as a fraction of the viewport, 0 top to 1 bottom. */
  y: number;
  /** Height as a fraction of the viewport. */
  height: number;
  /** Horizontal drift speed for parallax. 0 pins the layer. */
  parallax: number;
  /** Deterministic detail seed for that band. */
  seed: number;
}

export interface SceneryProps {
  /** How many discrete props to scatter in the foreground. */
  count: number;
  kind: 'mast' | 'lamp' | 'gantry' | 'tree' | 'crane' | 'sign';
  color: string;
  seed: number;
}

export interface Scenery {
  id: string;
  worldId: string;
  mode: SceneryMode;
  /** Sky gradient, top to bottom. */
  sky: [string, string];
  /** Horizon glow colour. */
  horizon: string;
  layers: SceneryLayer[];
  props: SceneryProps;
  /** Fog density for the 3D stage. 0 disables it. */
  fog: number;
  /** Ambient light colour for the 3D stage. */
  ambient: string;
  /** Directional light colour for the 3D stage. */
  key: string;
  /** Key light intensity, 0.1 to 3. */
  intensity: number;
}

/** Stable hash. Same input, same scenery, every time. */
function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return Math.abs(value % 2147483647);
}

/** Deterministic pseudo-random sequence. */
function sequence(seed: number): () => number {
  let state = seed % 2147483647 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const PALETTES: { sky: [string, string]; horizon: string; ambient: string; key: string }[] = [
  { sky: ['#0b1b2a', '#20475e'], horizon: '#5d94a8', ambient: '#6d8ba3', key: '#ffd9a0' },
  { sky: ['#1a1030', '#4a2350'], horizon: '#b4557a', ambient: '#7d6a94', key: '#ffc9e0' },
  { sky: ['#12211a', '#2f4a33'], horizon: '#7fa07a', ambient: '#71897a', key: '#e8f0c8' },
  { sky: ['#2a1608', '#6b3a12'], horizon: '#d98b3f', ambient: '#9c7a56', key: '#ffe3ac' },
  { sky: ['#0f1216', '#2c333c'], horizon: '#7f8c99', ambient: '#828b95', key: '#e6edf3' },
  { sky: ['#241019', '#5c2430'], horizon: '#c46a6a', ambient: '#9a7276', key: '#ffd3c2' },
];

const PROP_KINDS: SceneryProps['kind'][] = ['mast', 'lamp', 'gantry', 'tree', 'crane', 'sign'];

/**
 * Build the scenery for a world. `variant` re-rolls the landscape while
 * keeping the world's identity and palette family.
 */
export function buildScenery(worldId: string, variant = 0): Scenery {
  const seed = hash(`${worldId}:${variant}`);
  const random = sequence(seed);
  const palette = PALETTES[seed % PALETTES.length];

  const layerCount = 4 + (seed % 2);
  const layers: SceneryLayer[] = [];
  for (let index = 0; index < layerCount; index += 1) {
    const depth = index / layerCount;
    layers.push({
      depth,
      kind: index === 0 ? 'sky' : index === layerCount - 1 ? 'foreground' : 'ridge',
      color: mixHex(palette.horizon, '#0a0a0c', 0.15 + depth * 0.7),
      y: 0.42 + depth * 0.16 + random() * 0.04,
      height: 0.2 + random() * 0.16,
      parallax: 0.06 + depth * 0.34,
      seed: Math.floor(random() * 2147483647),
    });
  }
  layers.push({
    depth: 0.95,
    kind: 'haze',
    color: palette.horizon,
    y: 0.6,
    height: 0.28,
    parallax: 0.02,
    seed: Math.floor(random() * 2147483647),
  });

  return {
    id: `${worldId}-${variant}`,
    worldId,
    mode: '2d',
    sky: palette.sky,
    horizon: palette.horizon,
    layers,
    props: {
      count: 3 + (seed % 5),
      kind: PROP_KINDS[seed % PROP_KINDS.length],
      color: mixHex(palette.key, '#0a0a0c', 0.55),
      seed: Math.floor(random() * 2147483647),
    },
    fog: 0.25 + (seed % 30) / 100,
    ambient: palette.ambient,
    key: palette.key,
    intensity: 0.8 + (seed % 60) / 100,
  };
}

/** Blend two hex colours. amount 0 keeps `from`, 1 keeps `to`. */
export function mixHex(from: string, to: string, amount: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  };
  const a = parse(from);
  const b = parse(to);
  const blend = a.map((value, index) => Math.round(value + (b[index] - value) * amount));
  return `#${blend.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** Every scenery a world can roll, in variant order. */
export function sceneryVariants(worldId: string, count = 8): Scenery[] {
  return Array.from({ length: count }, (_unused, index) => buildScenery(worldId, index));
}
