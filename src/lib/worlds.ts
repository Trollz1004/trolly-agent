/**
 * Infinite Worlds — worlds, lorebooks, and starter media.
 *
 * Clean-room implementation of the *feature set* of the Infinite Worlds
 * storytelling platform (Friendly Fox Games): a world holds instructions,
 * keyword-triggered lorebooks, tracked items, and per-lorebook starter media.
 *
 * Every starter image and video in a lorebook depicts the SAME woman. That is
 * a hard invariant, not a style choice: the video starter is an image-to-video
 * job whose source is the lorebook's primary image, and every prompt carries
 * the identical `appearance` string for that character.
 *
 * Depicted people are always explicitly 21 or older. No minors, no gore.
 */

export type LorebookEntryKind = 'anchor' | 'setting' | 'faction' | 'character' | 'event';

export interface CharacterLook {
  /** Display name used inside the world and in prompts. */
  name: string;
  /** Explicit age. Must be 21 or older. */
  age: number;
  /**
   * Ethnicity descriptor. Deliberately varied across the preset set so the
   * cast does not collapse onto one look.
   */
  ethnicity: string;
  hair: string;
  eyes: string;
  build: string;
  wardrobe: string;
}

export interface StarterSpec {
  /** What the still shows. Always the same character as the video starter. */
  prompt: string;
  /** Negative prompt shared by every starter in the lorebook. */
  negative: string;
  seed: number;
  width: number;
  height: number;
  steps: number;
  cfg: number;
}

export interface AvatarSlots {
  /**
   * A 2D portrait path for the character. Optional: a lorebook can ship a
   * portrait, a 3D model, or both.
   */
  portraitPath?: string;
  /**
   * A VRM/GLB model the Stage can swap in live. The slot is a path, not an
   * embedded model, so the same premade works with any compatible avatar.
   */
  modelPath?: string;
  /** Whether the Stage may swap the model at runtime. */
  swappable: boolean;
}

export interface LorebookEntry {
  id: string;
  kind: LorebookEntryKind;
  /** Triggers that pull this block into the instructions. */
  keywords: string[];
  /** The instruction text injected when a keyword matches. */
  content: string;
  priority: number;
  /** The character every starter in this entry depicts. */
  subject: CharacterLook;
  /** Three stills, first one is the identity anchor for the video. */
  images: [StarterSpec, StarterSpec, StarterSpec];
  /** One clip, derived from images[0]. */
  video: StarterSpec;
  /** Avatar premade slots: a 2D portrait and a swappable 3D model. */
  avatar: AvatarSlots;
}

export interface WorldAsset {
  kind: 'image' | 'video';
  lorebookId: string;
  /** Index of the still, or -1 for the clip. */
  index: number;
  file: string;
  url: string;
  seed: number;
  prompt: string;
  createdAt: string;
}

export interface WorldDoc {
  world: WorldPreset;
  scenery: import('./scenery.js').Scenery;
  assets: WorldAsset[];
}

export interface TrackedItem {
  id: string;
  name: string;
  type: 'string' | 'number' | 'boolean' | 'yaml';
  value: string;
}

export interface WorldPreset {
  id: string;
  title: string;
  description: string;
  objective: string;
  firstAction: string;
  mainInstructions: string;
  imageStyle: string;
  victory: string;
  defeat: string;
  /** Style preset name, mirroring the platform's named image styles. */
  stylePreset: string;
  trackedItems: TrackedItem[];
  lorebooks: LorebookEntry[];
}

/** Minimum age for anyone depicted. */
export const MINIMUM_AGE = 21;

/**
 * Appearance string used in every prompt for one character. Changing this
 * string changes the character's face, so all starters of a lorebook share it.
 */
export function appearancePrompt(look: CharacterLook): string {
  if (!Number.isInteger(look.age) || look.age < MINIMUM_AGE) {
    throw new Error(`Depicted characters must be ${MINIMUM_AGE} or older.`);
  }
  return [
    `a ${look.age} year old ${look.ethnicity} woman`,
    look.hair,
    `${look.eyes} eyes`,
    look.build,
    `wearing ${look.wardrobe}`,
  ].join(', ');
}

/** The identity anchor every starter of the lorebook shares. */
export function identityAnchor(look: CharacterLook): string {
  return [
    look.name,
    `a ${look.age} year old ${look.ethnicity} woman`,
    look.hair,
    `${look.eyes} eyes`,
    look.build,
  ].join(' | ');
}

/** Stable hash so a lorebook's seeds never change between runs. */
export function stableSeed(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 2147483647);
}

const SHOT_ANGLES = [
  'waist-up portrait, looking at the viewer, calm expression',
  'three-quarter view, mid-stride, glancing over her shoulder',
  'seated, hands folded, warm natural light, half-smile',
];

const SHOT_SETTINGS = [
  'a cluttered workshop bench behind her, dust in the air',
  'a rain-slick alley with neon signage out of focus',
  'a sunlit reading room with tall windows behind her',
];

/**
 * Build the three stills and the clip for one character. The clip reuses the
 * first still as its identity source, so the woman cannot change mid-lorebook.
 */
export function buildStarters(
  look: CharacterLook,
  world: { title: string; imageStyle: string },
  negative: string,
  baseSeed: number,
): { images: [StarterSpec, StarterSpec, StarterSpec]; video: StarterSpec } {
  const appearance = appearancePrompt(look);
  const images = SHOT_ANGLES.map((angle, index) => {
    const setting = SHOT_SETTINGS[index % SHOT_SETTINGS.length];
    return {
      prompt: [
        appearance,
        angle,
        setting,
        world.imageStyle,
        'single subject, consistent character, high detail, sharp focus',
      ].join(', '),
      negative,
      seed: baseSeed + index * 7919,
      width: 832,
      height: 1216,
      steps: 30,
      cfg: 7,
    };
  }) as [StarterSpec, StarterSpec, StarterSpec];

  const video: StarterSpec = {
    prompt: [
      appearance,
      'slow gentle motion, subtle breathing and blinking, camera holds steady',
      world.imageStyle,
      'consistent character, smooth motion, high detail',
    ].join(', '),
    negative,
    seed: baseSeed,
    width: 832,
    height: 1216,
    steps: 4,
    cfg: 1,
  };

  return { images, video };
}

/**
 * Ethnicity pool for the preset cast. Wide on purpose so the presets do not
 * read as one repeated look.
 */
const ETHNICITIES = [
  'West African',
  'Nigerian',
  'Ethiopian',
  'Kenyan',
  'South Indian',
  'North Indian',
  'Bengali',
  'Filipina',
  'Vietnamese',
  'Indonesian',
  'Japanese',
  'Chinese',
  'Korean',
  'Javanese',
  'Moroccan',
  'Egyptian',
  'Levantine',
  'Persian',
  'Turkish',
  'Greek',
  'Italian',
  'Nigerian-French',
  'Brazilian',
  'Colombian',
  'Mexican',
  'Peruvian',
  'Haitian',
  'Samoan',
  'Maori',
  'Polish',
  'Swedish',
  'Irish',
  'Romanian',
  'Armenian',
  'Georgian',
  'Kazakh',
  'Nepalese',
  'Sri Lankan',
  'Thai',
  'Cambodian',
  'Haitian-Creole',
];

const HAIRS = [
  'long black hair in tight braids',
  'short cropped natural hair',
  'shoulder-length wavy dark hair',
  'coarse curly hair pulled back',
  'straight auburn hair to the waist',
  'buzzed sides with a long tied-back top',
  'thick shoulder-length coils',
  'a sleek high ponytail',
  'chin-length bob with blunt bangs',
  'long honey-brown hair in a low braid',
  'silver-grey locs',
  'thick dark red hair loose around her shoulders',
];

const EYES = [
  'deep brown',
  'warm amber',
  'dark grey',
  'pale green',
  'honey brown',
  'near black',
  'light hazel',
  'stormy blue',
];

const BUILDS = [
  'athletic build',
  'curvy build',
  'lean build',
  'tall and broad-shouldered',
  'compact build',
  'soft-shouldered build',
];

const WARDROBES = [
  'a worn canvas work jacket over a grey tee',
  'a charcoal turtleneck and tailored trousers',
  'a long olive field coat with a satchel',
  'a fitted ribbed sweater and denim',
  'a dark leather harness over a black tee',
  'a cream linen shirt with rolled sleeves',
  'a quilted vest over a thermal top',
  'a deep red dress with a slit hem',
];

const NAMES = [
  'Marisol', 'Nadia', 'Ingrid', 'Yusra', 'Tamsin', 'Zuri', 'Leilani', 'Sanne',
  'Priya', 'Anouk', 'Keziah', 'Amara', 'Suvi', 'Noor', 'Beatriz', 'Xiomara',
  'Halina', 'Tenzin', 'Oyelaran', 'Sabine', 'Rosalind', 'Mira', 'Esperanza', 'Ayla',
];

/** Deterministic pick so a preset always produces the same cast. */
function pick<T>(list: T[], seed: number, offset: number): T {
  return list[(seed + offset * 2654435761) % list.length];
}

interface PresetSeed {
  id: string;
  title: string;
  description: string;
  objective: string;
  firstAction: string;
  mainInstructions: string;
  imageStyle: string;
  stylePreset: string;
  victory: string;
  defeat: string;
  kind: LorebookEntryKind;
  keywords: string[];
  content: string;
  trackedItems: TrackedItem[];
}

const PRESET_SEEDS: PresetSeed[] = [
  {
    id: 'saltworks',
    title: 'The Saltworks Ledger',
    description: 'A drowned salt refinery where the tide keeps its own accounts.',
    objective: 'Settle the ledger before the spring tide erases the last page.',
    firstAction: 'You wake on the lower gantry with salt in your boots and a brass key in your hand.',
    mainInstructions:
      'Narrate in third person, one paragraph per turn, then list three options. Keep the tide as a clock.',
    imageStyle: 'cinematic photography, soft overcast light, muted teal and rust palette',
    stylePreset: 'Photorealistic 1',
    victory: 'The ledger is balanced and the key is returned to the owner.',
    defeat: 'The spring tide takes the lower gallery before the ledger is settled.',
    kind: 'anchor',
    keywords: ['ledger', 'saltworks', 'tide', 'brass key'],
    content:
      'The Saltworks Ledger records every grain of salt harvested by the refinery. Entries are signed by the tide keeper. A missing signature means the salt was taken by someone other than the crew.',
    trackedItems: [
      { id: 'ledger-pages', name: 'Ledger Pages', type: 'number', value: '0' },
      { id: 'signature', name: 'Tide Keeper Signature', type: 'string', value: '' },
    ],
  },
  {
    id: 'nightmarket',
    title: 'Nine Bells at Nightmarket',
    description: 'A floating night market that only opens when the ninth bell is stolen.',
    objective: 'Recover the ninth bell before the market closes for good.',
    firstAction: 'A child presses a cold brass bell into your palm and runs.',
    mainInstructions:
      'Trade with vendors, read their goods, and let the crowd react to your choices. Describe sound as carefully as sight.',
    imageStyle: 'neon-noir photography, rain haze, saturated magenta and cyan',
    stylePreset: 'Cyberpunk',
    victory: 'The ninth bell rings over the market and the stalls stay open.',
    defeat: 'The market folds into itself with the bell still missing.',
    kind: 'anchor',
    keywords: ['bell', 'nightmarket', 'vendor', 'brass key'],
    content:
      'Nine bells mark the hours of the nightmarket. The ninth is kept by the market itself and lent out only to a guest it trusts.',
    trackedItems: [
      { id: 'bell-owner', name: 'Bell Keeper', type: 'string', value: '' },
      { id: 'credit', name: 'Market Credit', type: 'number', value: '3' },
    ],
  },
  {
    id: 'orrery-house',
    title: 'The Orrery House',
    description: 'A clockwork observatory that models a sky that has not happened yet.',
    objective: 'Wind the orrery correctly and see tomorrow before it arrives.',
    firstAction: 'A brass arm swings past your shoulder and stops, waiting for a hand.',
    mainInstructions:
      'Treat the machine as a character with moods. Every gear has a name and a grudge.',
    imageStyle: 'warm candlelit interior photography, deep amber and shadow',
    stylePreset: 'Concept Art',
    victory: 'The orrery reaches tomorrow and holds it steady.',
    defeat: 'The mechanism runs past tomorrow and jams.',
    kind: 'anchor',
    keywords: ['orrery', 'gear', 'observatory', 'brass key'],
    content:
      'The Orrery House keeps a mechanical model of every possible tomorrow. Winding it wrong does not break the machine; it just makes a different tomorrow real.',
    trackedItems: [
      { id: 'winding', name: 'Winding Turns', type: 'number', value: '0' },
      { id: 'tomorrow', name: "Tomorrow's Sky", type: 'string', value: '' },
    ],
  },
  {
    id: 'greenhouse',
    title: 'Coldhouse Conservatory',
    description: 'A botanical archive kept cold enough to keep the plants remembering.',
    objective: 'Bring the last flowering specimen back to temperature.',
    firstAction: 'The greenhouse door is open and the frost is retreating in a neat line.',
    mainInstructions:
      'Track temperature, trust, and the condition of each specimen. Keep the prose cool and exact.',
    imageStyle: 'pale greenhouse photography, diffuse white light, green and frost blue',
    stylePreset: 'Illustration 2',
    victory: 'The specimen blooms and the archive record is complete.',
    defeat: 'The last specimen is lost to the cold.',
    kind: 'anchor',
    keywords: ['greenhouse', 'specimen', 'frost', 'brass key'],
    content:
      'Coldhouse stores specimens that still remember the season they were cut from. Warm them and the memory returns with them.',
    trackedItems: [
      { id: 'temperature', name: 'Case Temperature', type: 'number', value: '-4' },
      { id: 'specimen', name: 'Last Specimen', type: 'string', value: '' },
    ],
  },
  {
    id: 'tramline',
    title: 'The Tramline to Nowhere',
    description: 'A night tram that collects passengers who were never booked.',
    objective: 'Get every passenger off before the line reaches its terminus.',
    firstAction: 'The conductor takes your ticket, studies it, and hands it back blank.',
    mainInstructions:
      'Run the route as a sequence of stops. Each stop reveals one passenger story. Keep the tone kind but unsentimental.',
    imageStyle: 'street photography at night, sodium streetlight, wet asphalt',
    stylePreset: 'Retro Video Game',
    victory: 'The tram empties at the depot and the line is closed for service.',
    defeat: 'The terminus arrives with the passengers still aboard.',
    kind: 'anchor',
    keywords: ['tram', 'conductor', 'passenger', 'brass key'],
    content:
      'The night tram runs a route that was built for a service that never existed. It collects passengers who have lost their way between destinations.',
    trackedItems: [
      { id: 'aboard', name: 'Passengers Aboard', type: 'number', value: '4' },
      { id: 'stops', name: 'Stops Made', type: 'number', value: '0' },
    ],
  },
  {
    id: 'printworks',
    title: 'The Midnight Printworks',
    description: 'A press that prints the news of tomorrow and cannot be read until it happens.',
    objective: 'Print a story that has not happened yet, and make it true.',
    firstAction: 'Fresh ink is still wet on a sheet nobody wrote.',
    mainInstructions:
      'Let the machine be the antagonist. Describe the newsroom through sound, ink, and the smell of paper.',
    imageStyle: 'press-room documentary photography, harsh work lights, black and amber',
    stylePreset: 'Modern comic',
    victory: 'The story prints true and the presses stop.',
    defeat: 'The printed story comes true first, and it is wrong.',
    kind: 'anchor',
    keywords: ['press', 'printworks', 'news', 'brass key'],
    content:
      'The printworks runs tomorrow\'s news a night early. Editorials, obituaries, and weather are all set in type before they occur.',
    trackedItems: [
      { id: 'copies', name: 'Copies Printed', type: 'number', value: '0' },
      { id: 'headline', name: 'Headline', type: 'string', value: '' },
    ],
  },
  {
    id: 'rooftop',
    title: 'The Rooftop Weather Bureau',
    description: 'A forecast station on a roof where the weather is assigned, not observed.',
    objective: 'File one true forecast before the assignment is enforced.',
    firstAction: 'A barometer needle swings hard the moment you step onto the roof.',
    mainInstructions:
      'Assign weather with intent. Weather is a character with motives in this world.',
    imageStyle: 'high-contrast rooftop photography, storm light, slate and gold',
    stylePreset: 'Epic fantasy',
    victory: 'The forecast is filed and the sky accepts it.',
    defeat: 'The assigned weather arrives regardless, and the bureau is dissolved.',
    kind: 'anchor',
    keywords: ['forecast', 'bureau', 'barometer', 'brass key'],
    content:
      'The bureau does not measure weather; it assigns it. A filed forecast becomes true. An unfiled one becomes whatever the senior forecaster wanted.',
    trackedItems: [
      { id: 'forecast', name: 'Filed Forecast', type: 'string', value: '' },
      { id: 'cred', name: 'Forecaster Standing', type: 'string', value: '' },
    ],
  },
  {
    id: 'ferry',
    title: 'The Ferry That Waits',
    description: 'A ferry that only leaves for passengers who are already late.',
    objective: 'Board before the departure you keep postponing.',
    firstAction: 'The gangplank is down and the engine is already running.',
    mainInstructions:
      'Every delay is a character. Be precise about who is waiting and what they are waiting for.',
    imageStyle: 'coastal morning photography, cold blue water, warm cabin light',
    stylePreset: 'Photorealistic 2',
    victory: 'You board and the crossing begins.',
    defeat: 'The ferry leaves without you and the wait becomes permanent.',
    kind: 'anchor',
    keywords: ['ferry', 'gangplank', 'crossing', 'brass key'],
    content:
      'The ferry departs for the harbour you are avoiding. Departures are scheduled against your own lateness, not the tide.',
    trackedItems: [
      { id: 'delay', name: 'Delays Taken', type: 'number', value: '0' },
      { id: 'crossing', name: 'Crossing Time', type: 'string', value: '' },
    ],
  },
  {
    id: 'observatory',
    title: 'The Lighthouse Catalogue',
    description: 'A keeper\'s catalogue of ships that never arrived, indexed by light.',
    objective: 'Correct one entry in the keeper\'s catalogue.',
    firstAction: 'The keeper slides the catalogue across the desk and underlines a name.',
    mainInstructions:
      'Catalogue entries are terse. Let the player infer the tragedy from the record, not from narration.',
    imageStyle: 'seaside lighthouse photography, storm blue, salt-bleached whites',
    stylePreset: 'Classic',
    victory: 'One entry is corrected and the light turns steady.',
    defeat: 'The light goes out and the catalogue is sealed.',
    kind: 'anchor',
    keywords: ['catalogue', 'lighthouse', 'keeper', 'brass key'],
    content:
      'The catalogue records every ship the light guided home. Some entries describe ships that never sailed. Correcting an entry is how a ship is released.',
    trackedItems: [
      { id: 'entries', name: 'Entries Corrected', type: 'number', value: '0' },
      { id: 'ship', name: 'Corrected Entry', type: 'string', value: '' },
    ],
  },
  {
    id: 'atelier',
    title: 'The Atelier of Borrowed Faces',
    description: 'A workshop that lends faces to people who have run out of their own.',
    objective: 'Return the face you borrowed.',
    firstAction: 'A mirror on the workbench shows a face that is almost, but not quite, yours.',
    mainInstructions:
      'Faces are objects here. Handle them carefully in the prose and let the borrower be responsible.',
    imageStyle: 'artist atelier photography, soft north light, dust and canvas',
    stylePreset: 'Ink drawing',
    victory: 'The borrowed face is returned and the mirror shows your own again.',
    defeat: 'The workshop keeps both faces, and one of them is now wearing the other.',
    kind: 'anchor',
    keywords: ['atelier', 'face', 'mirror', 'brass key'],
    content:
      'The atelier lends faces to those whose own have been lost, worn out, or refused. A loan is repaid in the same currency.',
    trackedItems: [
      { id: 'loans', name: 'Active Loans', type: 'number', value: '1' },
      { id: 'mirror', name: 'Mirror Face', type: 'string', value: '' },
    ],
  },
];

const BASE_NEGATIVE = [
  'blurry', 'low quality', 'distorted face', 'extra limbs', 'deformed hands',
  'watermark', 'text', 'signature', 'child', 'underage', 'young-looking',
].join(', ');

/** Build the full preset set: ten worlds, each with one anchor lorebook. */
export function buildPresetWorlds(): WorldPreset[] {
  return PRESET_SEEDS.map((seed) => {
    const worldSeed = stableSeed(seed.id);
    const subject: CharacterLook = {
      name: pick(NAMES, worldSeed, 1),
      age: 21 + (worldSeed % 12),
      ethnicity: pick(ETHNICITIES, worldSeed, 2),
      hair: pick(HAIRS, worldSeed, 3),
      eyes: pick(EYES, worldSeed, 4),
      build: pick(BUILDS, worldSeed, 5),
      wardrobe: pick(WARDROBES, worldSeed, 6),
    };
    const { images, video } = buildStarters(
      subject,
      { title: seed.title, imageStyle: seed.imageStyle },
      BASE_NEGATIVE,
      stableSeed(`${seed.id}:${subject.name}`),
    );
    return {
      id: seed.id,
      title: seed.title,
      description: seed.description,
      objective: seed.objective,
      firstAction: seed.firstAction,
      mainInstructions: seed.mainInstructions,
      imageStyle: seed.imageStyle,
      stylePreset: seed.stylePreset,
      victory: seed.victory,
      defeat: seed.defeat,
      trackedItems: seed.trackedItems,
      lorebooks: [
        {
          id: `${seed.id}-anchor`,
          kind: seed.kind,
          keywords: seed.keywords,
          content: seed.content,
          priority: 100,
          subject,
          images,
          video,
          avatar: {
            portraitPath: undefined,
            modelPath: undefined,
            swappable: true,
          },
        },
      ],
    };
  });
}

/** A world with its lorebooks and tracked items rendered for a model prompt. */
export function renderWorldPrompt(world: WorldPreset, matchedKeywords: string[] = []): string {
  const blocks: string[] = [
    `[World] ${world.title}`,
    world.description,
    `[Objective] ${world.objective}`,
    `[Style] ${world.mainInstructions}`,
    world.imageStyle,
  ];
  const matched = world.lorebooks.filter((entry) =>
    matchedKeywords.some((keyword) =>
      entry.keywords.some((entryKeyword) => entryKeyword.toLowerCase() === keyword.toLowerCase()),
    ),
  );
  for (const entry of matched) {
    blocks.push(`[Lore: ${entry.keywords.join(', ')}] ${entry.content}`);
  }
  if (!matched.length) {
    for (const entry of world.lorebooks) {
      blocks.push(`[Lore: ${entry.keywords.join(', ')}] ${entry.content}`);
    }
  }
  return blocks.join('\n');
}
