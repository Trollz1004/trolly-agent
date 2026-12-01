import lanternFleet from '../assets/lorebooks/lantern-fleet.jpg';
import neonKowloon from '../assets/lorebooks/neon-kowloon.jpg';
import glassOrchard from '../assets/lorebooks/glass-orchard.jpg';
import saltStarlight from '../assets/lorebooks/salt-starlight.jpg';
import cartographersDebt from '../assets/lorebooks/cartographers-debt.jpg';
import deepSignal from '../assets/lorebooks/deep-signal.jpg';
import fablesKitchen from '../assets/lorebooks/fables-kitchen.jpg';
import type { LorebookRecord } from './lorebook-types.ts';
import { LOREBOOK_SEEDS } from './lorebook-library.ts';

/**
 * The built-in shelf: plain data from the library, with each portrait bound
 * here so the library stays importable by Node tests.
 */
const AVATARS: Record<string, string> = {
  'builtin-lantern-fleet': lanternFleet,
  'builtin-neon-kowloon': neonKowloon,
  'builtin-glass-orchard': glassOrchard,
  'builtin-salt-starlight': saltStarlight,
  'builtin-cartographers-debt': cartographersDebt,
  'builtin-deep-signal': deepSignal,
  'builtin-fables-kitchen': fablesKitchen,
};

export const BUILT_IN_LOREBOOKS: LorebookRecord[] = LOREBOOK_SEEDS.map((seed) => ({
  ...seed,
  avatar: AVATARS[seed.id] ?? '',
}));
