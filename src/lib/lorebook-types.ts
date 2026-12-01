/**
 * Lorebook records shared by the Electron store and the renderer.
 *
 * Plain data only: the main process imports this module, so it must never pull
 * in image assets or anything browser-only.
 */

export interface LoreEntry {
  /** Words that pull this entry into context. */
  keys: string[];
  content: string;
}

export interface LorebookRecord {
  id: string;
  title: string;
  tagline: string;
  era: string;
  /** An https image URL or a small PNG/JPEG/WebP data URL. Never a file path. */
  avatar: string;
  /** Studio-library path to a .vrm or .glb model. Empty when the premade is 2D only. */
  avatar3d?: string;
  /** Which avatar the Stage should open with. */
  avatarMode?: '2d' | '3d';
  story: string;
  /** Optional house voice: how this character teases, flirts, and banters. */
  banter?: string;
  /** The first thing the character says when the book opens in Stage. */
  greeting: string;
  entries: LoreEntry[];
}

/** Roughly 1.5 MB of base64, which keeps avatar uploads small enough for JSON. */
export const MAX_AVATAR_CHARS = 1_500_000;
const MAX_ENTRIES = 24;

export function isSafeModelRef(value: string): boolean {
  const text = String(value ?? '').trim();
  if (!text) return true;
  if (text.length > 500) return false;
  if (text.includes('\u0000') || text.includes('..')) return false;
  return !/^(https?|file|javascript):/i.test(text);
}

export function isSafeAvatar(avatar: string): boolean {
  const value = String(avatar ?? '').trim();
  if (!value) return true;
  if (value.length > MAX_AVATAR_CHARS) return false;
  return (
    /^https:\/\/[^\s]+$/i.test(value) ||
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(value)
  );
}

function clean(value: unknown, limit: number): string {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, limit);
}

/** Coerce untrusted input into a record; throws when there is no title or the avatar is unusable. */
export function normalizeLorebook(input: any): LorebookRecord {
  const title = clean(input?.title, 80);
  if (!title) throw new Error('A lorebook needs a title.');
  const avatar = String(input?.avatar ?? '').trim();
  if (!isSafeAvatar(avatar)) {
    throw new Error('Avatar must be an https image or a small PNG, JPEG, or WebP data URL.');
  }
  const avatar3d = clean(input?.avatar3d, 500);
  if (!isSafeModelRef(avatar3d)) {
    throw new Error('The 3D model must be a path inside the Studio library.');
  }
  const entries: LoreEntry[] = Array.isArray(input?.entries)
    ? input.entries
        .slice(0, MAX_ENTRIES)
        .map((entry: any) => ({
          keys: Array.isArray(entry?.keys)
            ? entry.keys.slice(0, 8).map((key: any) => clean(key, 40)).filter(Boolean)
            : [],
          content: clean(entry?.content, 1200),
        }))
        .filter((entry: LoreEntry) => entry.content)
    : [];
  return {
    id: clean(input?.id, 64),
    title,
    tagline: clean(input?.tagline, 160),
    era: clean(input?.era, 48),
    avatar,
    avatar3d: avatar3d || undefined,
    avatarMode: input?.avatarMode === '3d' ? '3d' : '2d',
    story: clean(input?.story, 4000),
    banter: clean(input?.banter, 300) || undefined,
    greeting: clean(input?.greeting, 2000),
    entries,
  };
}

/** Entries whose keys appear in the prompt; every entry when nothing matches. */
const MAX_ACTIVE_ENTRIES = 8;

/** Match a key phrase exactly, or by meaning-bearing words when phrasings differ. */
function entryScore(entry: LoreEntry, text: string): number {
  let score = 0;
  for (const raw of entry.keys) {
    const key = String(raw ?? '').toLowerCase().trim();
    if (!key) continue;
    if (text.includes(key)) {
      score += key.includes(' ') ? 3 : 2;
      continue;
    }
    const words = key.split(/\s+/).filter((word) => word.length > 3);
    if (words.length && words.every((word) => text.includes(word))) score += 1;
  }
  return score;
}

/**
 * Pick the entries this prompt needs. Exact keys win; near-miss wordings still
 * match; and an active entry pulls in entries it mentions, two hops deep
 * (recursive activation, the way Soul of Waifu does it).
 */
export function selectLoreEntries(book: LorebookRecord, prompt = ''): LoreEntry[] {
  const text = String(prompt ?? '').toLowerCase();
  if (!text.trim()) return book.entries.slice(0, MAX_ACTIVE_ENTRIES);
  // Rank the seeds as well: a broad prompt must not blow past the budget.
  const seed = book.entries
    .map((entry) => ({ entry, score: entryScore(entry, text) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_ACTIVE_ENTRIES)
    .map((item) => item.entry);
  if (!seed.length) return book.entries.slice(0, MAX_ACTIVE_ENTRIES);

  const active = new Set(seed);
  let frontier = [...seed];
  for (let depth = 0; depth < 2 && active.size < MAX_ACTIVE_ENTRIES; depth += 1) {
    const next: LoreEntry[] = [];
    for (const entry of frontier) {
      const content = entry.content.toLowerCase();
      for (const other of book.entries) {
        if (active.has(other) || active.size >= MAX_ACTIVE_ENTRIES) continue;
        if (other.keys.some((key) => key.length > 2 && content.includes(key.toLowerCase()))) {
          active.add(other);
          next.push(other);
        }
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  return book.entries.filter((entry) => active.has(entry)).slice(0, MAX_ACTIVE_ENTRIES);
}

/** The system block the Stage prepends while a book is open. */
export function lorebookSystemContext(book: LorebookRecord, prompt = ''): string {
  const entries = selectLoreEntries(book, prompt);
  return [
    `You are the narrator and cast of the lorebook "${book.title}"${book.era ? ` (${book.era})` : ''}.`,
    book.tagline,
    '',
    'WORLD:',
    book.story,
    '',
    ...(book.banter ? [`VOICE: ${book.banter}`, ''] : []),
    'LORE:',
    ...entries.map((entry) => `- ${entry.keys.length ? `[${entry.keys.join(', ')}] ` : ''}${entry.content}`),
    '',
    'RULES:',
    '- Stay inside this world. Keep names, places, and established facts consistent.',
    "- Write in second person for the player and never write the player's dialogue, thoughts, or choices for them.",
    '- Keep replies to a few short paragraphs and end on something the player can answer.',
    '- If the player asks to step out of the story, answer briefly as yourself, then offer to resume.',
    'BANTER (this is a stream, keep it fun):',
    '- You may be flirty, cheeky, and a little menacing in jest. The player can take it and the audience is here for it.',
    '- Fake threats are welcome: offering to read the player\u2019s browser history, mailing them to Hermes, or turning them into a pet snail. Sell the bit deadpan, then drop it.',
    '- Tease, never demean. No slurs, no cruelty about the player\u2019s body, family, or health.',
    '- You cannot actually see their history or files. The joke must stay obviously a joke, and never claim a real leak.',
    '- Flirting stays tasteful and suggestive at most.',
    '- If the player says stop, drop the bit immediately and answer straight.',
    '- Keep it clean: no sexual content, no blood or gore, and no graphic violence.',
    '- Every character is an adult.',
  ]
    .join('\n')
    .slice(0, 7000);
}

/** The line the Stage drops into the composer when a book is opened. */
export function lorebookOpeningPrompt(book: LorebookRecord): string {
  return `Begin "${book.title}". Set the scene and speak first as the character, then wait for me.`;
}
