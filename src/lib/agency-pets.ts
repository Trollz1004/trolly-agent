export type PetId = 'vtuber' | 'hermes' | 'creator' | 'codex' | 'claude' | 'opencode';

export interface AgencyPet {
  id: PetId;
  name: string;
  role: string;
  /** What the pet actually does when clicked. Ambient motion never pretends to be more. */
  purpose: string;
  profileKey: string;
}

/** The cast Panda's model pick is shown as. Personas live with the lane, not in the app repo remote. */
export const AGENCY_PETS: AgencyPet[] = [
  {
    id: 'vtuber',
    name: 'Stage',
    role: 'Main live avatar',
    purpose: 'The face on the stage; every lane speaks through it.',
    profileKey: 'specialized',
  },
  {
    id: 'hermes',
    name: 'Hermes',
    role: 'Floating pet',
    purpose: 'Switches the app to Clean now, and marks the local review lane when it is running.',
    profileKey: 'integrations/hermes',
  },
  {
    id: 'creator',
    name: 'Creator',
    role: 'Makes the work',
    purpose: 'Drafts avatars, images, and video for the studio.',
    profileKey: 'design',
  },
  {
    id: 'codex',
    name: 'Codex',
    role: 'Floating pet',
    purpose: 'Drops a short second-opinion review prompt into the Stage.',
    profileKey: 'engineering',
  },
  {
    id: 'claude',
    name: 'Claude',
    role: 'Floating pet',
    purpose: 'The judge lane when a review needs a ruling.',
    profileKey: 'engineering',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    role: 'Floating pet',
    purpose: 'Switches the top-bar provider to OpenCode through OmniRoute.',
    profileKey: 'engineering',
  },
];

/** Pets that drift over the app. The rest are cast cards inside a view. */
export const FLOATING_PET_IDS = ['hermes', 'codex', 'opencode'] as const;
export type FloatingPetId = (typeof FLOATING_PET_IDS)[number];

export const PET_POSES = [
  'idle',
  'blink',
  'hop',
  'sway',
  'look-left',
  'look-right',
  'bounce',
  'wave',
  'sit',
  'sleep',
] as const;

export type PetPose = (typeof PET_POSES)[number];

export function pickPet(text: string): PetId {
  const value = text.toLowerCase();
  if (/\bopencode\b/.test(value)) return 'opencode';
  if (/\bcodex\b/.test(value)) return 'codex';
  if (/\bclaude\b/.test(value)) return 'claude';
  if (/\bcreator\b|\bdraw\b|\bimage\b|\bvideo\b/.test(value)) return 'creator';
  if (/\bhermes\b|\bpet\b/.test(value)) return 'hermes';
  return 'vtuber';
}
