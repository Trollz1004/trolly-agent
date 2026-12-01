<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import type { Memory, MindDoc, Persona, Preferences, Recipe } from '../env';
import { lorebookSystemContext, type LorebookRecord } from '../lib/lorebook-types.ts';
import { BUILT_IN_LOREBOOKS } from '../lib/lorebooks.ts';

type Tab = 'Consciousness' | 'Lorebooks' | 'Memories' | 'Recipes' | 'Preferences';

const TABS: Tab[] = ['Consciousness', 'Lorebooks', 'Memories', 'Recipes', 'Preferences'];

const emit = defineEmits<{ (e: 'navigate', view: 'stage'): void }>();

const tab = ref<Tab>('Consciousness');
const doc = ref<MindDoc>({
  personas: [],
  memories: [],
  recipes: [],
  lorebooks: [],
  preferences: { adultContent: false, ageVerified: false },
});
const status = ref('');

/* Consciousness */
const personaName = ref('');
const personaContent = ref('');

/* Memories */
const memTitle = ref('');
const memContent = ref('');
const memTags = ref('');
const editingMemory = ref<string | null>(null);

/* Recipes */
const recTitle = ref('');
const recPrompt = ref('');
const editingRecipe = ref<string | null>(null);

/* Preferences: adult content is a preference gated behind an age check. */
const prefs = ref<Preferences>({ adultContent: false, ageVerified: false });
const birthDate = ref('');
const confirmAge21 = ref(false);
const prefsError = ref('');
const ageCutoff = new Date();
ageCutoff.setFullYear(ageCutoff.getFullYear() - 21);
const maxBirthDate = [
  ageCutoff.getFullYear(),
  String(ageCutoff.getMonth() + 1).padStart(2, '0'),
  String(ageCutoff.getDate()).padStart(2, '0'),
].join('-');

async function loadPrefs() {
  prefs.value = await window.trolly.mind.readPrefs();
}

async function verifyAge() {
  prefsError.value = '';
  try {
    prefs.value = await window.trolly.mind.verifyAge(birthDate.value);
    note('21+ age check recorded');
  } catch (err: any) {
    prefsError.value = String(err?.message ?? err);
  }
}

async function toggleAdultContent(on: boolean) {
  prefsError.value = '';
  try {
    prefs.value = await window.trolly.mind.setAdultContent(on);
    note(on ? 'Adult content enabled' : 'Adult content disabled');
  } catch (err: any) {
    prefsError.value = String(err?.message ?? err);
    // Reflect the server-side truth if the change was refused.
    prefs.value = await window.trolly.mind.readPrefs();
  }
}

async function resetVerification() {
  prefsError.value = '';
  prefs.value = await window.trolly.mind.resetVerification();
  birthDate.value = '';
  confirmAge21.value = false;
  note('21+ age check cleared');
}

async function load() {
  doc.value = await window.trolly.mind.read();
  await loadPrefs();
  const p = doc.value.personas[doc.value.personas.length - 1];
  if (p) {
    personaName.value = p.name;
    personaContent.value = p.content;
  }
}

function note(msg: string) {
  status.value = msg;
  setTimeout(() => {
    status.value = '';
  }, 2200);
}

async function savePersona() {
  const saved = await window.trolly.mind.savePersona({
    name: personaName.value,
    content: personaContent.value,
  });
  doc.value = await window.trolly.mind.read();
  note(`Consciousness saved at ${new Date(saved.updatedAt).toLocaleTimeString()}`);
}

async function saveMemory() {
  await window.trolly.mind.saveMemory({
    id: editingMemory.value ?? undefined,
    title: memTitle.value,
    content: memContent.value,
    tags: memTags.value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
  });
  memTitle.value = '';
  memContent.value = '';
  memTags.value = '';
  editingMemory.value = null;
  doc.value = await window.trolly.mind.read();
  note('Memory stored');
}

function editMemory(m: Memory) {
  editingMemory.value = m.id;
  memTitle.value = m.title;
  memContent.value = m.content;
  memTags.value = m.tags.join(', ');
  tab.value = 'Memories';
}

async function removeMemory(id: string) {
  await window.trolly.mind.deleteMemory(id);
  doc.value = await window.trolly.mind.read();
  note('Memory forgotten');
}

async function saveRecipe() {
  await window.trolly.mind.saveRecipe({
    id: editingRecipe.value ?? undefined,
    title: recTitle.value,
    prompt: recPrompt.value,
  });
  recTitle.value = '';
  recPrompt.value = '';
  editingRecipe.value = null;
  doc.value = await window.trolly.mind.read();
  note('Recipe saved');
}

function editRecipe(r: Recipe) {
  editingRecipe.value = r.id;
  recTitle.value = r.title;
  recPrompt.value = r.prompt;
  tab.value = 'Recipes';
}

async function removeRecipe(id: string) {
  await window.trolly.mind.deleteRecipe(id);
  doc.value = await window.trolly.mind.read();
  note('Recipe deleted');
}

/* ---------------------------------------------------------------- Lorebooks */

interface DraftEntry {
  keys: string;
  content: string;
}

interface DraftBook {
  id: string;
  title: string;
  tagline: string;
  era: string;
  avatar: string;
  avatar3d: string;
  avatarMode: '2d' | '3d';
  story: string;
  banter: string;
  greeting: string;
  entries: DraftEntry[];
}

const allBooks = computed<LorebookRecord[]>(() => [...BUILT_IN_LOREBOOKS, ...doc.value.lorebooks]);
const selectedBookId = ref(BUILT_IN_LOREBOOKS[0]?.id ?? '');
const selectedBook = computed(
  () => allBooks.value.find((book) => book.id === selectedBookId.value) ?? allBooks.value[0] ?? null,
);
const draft = ref<DraftBook | null>(null);
const loreError = ref('');
const avatarBusy = ref(false);
const avatarInput = ref<HTMLInputElement | null>(null);
const modelInput = ref<HTMLInputElement | null>(null);
const modelBusy = ref(false);

function isCustom(book: LorebookRecord): boolean {
  return doc.value.lorebooks.some((item) => item.id === book.id);
}

function selectBook(book: LorebookRecord) {
  selectedBookId.value = book.id;
  loreError.value = '';
}

function newBook() {
  draft.value = {
    id: '',
    title: '',
    tagline: '',
    era: '',
    avatar: '',
    avatar3d: '',
    avatarMode: '2d',
    story: '',
    banter: '',
    greeting: '',
    entries: [{ keys: '', content: '' }],
  };
  loreError.value = '';
}

function editBook(book: LorebookRecord) {
  draft.value = {
    id: book.id,
    title: book.title,
    tagline: book.tagline,
    era: book.era,
    avatar: book.avatar,
    avatar3d: book.avatar3d ?? '',
    avatarMode: book.avatarMode ?? (book.avatar3d ? '3d' : '2d'),
    story: book.story,
    banter: book.banter ?? '',
    greeting: book.greeting,
    entries: book.entries.length
      ? book.entries.map((entry) => ({ keys: entry.keys.join(', '), content: entry.content }))
      : [{ keys: '', content: '' }],
  };
  loreError.value = '';
}

function addEntry() {
  draft.value?.entries.push({ keys: '', content: '' });
}

function removeEntry(index: number) {
  if (!draft.value) return;
  draft.value.entries.splice(index, 1);
  if (!draft.value.entries.length) draft.value.entries.push({ keys: '', content: '' });
}

/** Downscale a chosen picture to a 512px JPEG so mind.json stays small. */
async function readAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a PNG, JPEG, or WebP picture.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Keep the avatar under 8 MB.');
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('That file is not a readable picture.'));
    picture.src = source;
  });
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This machine could not prepare the picture.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function modelFileName(path: string): string {
  return path ? path.split(/[\\/]/).pop() ?? path : '';
}

function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? '');
      resolve(value.slice(value.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.readAsDataURL(file);
  });
}

/** The 3D half of a premade lives in the Studio library, never in mind.json. */
async function attachModel(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file || !draft.value) return;
  if (!/\.(vrm|glb)$/i.test(file.name)) {
    loreError.value = 'Choose a .vrm or .glb model.';
    return;
  }
  if (file.size > 300 * 1024 * 1024) {
    loreError.value = 'Keep the model under 300 MB.';
    return;
  }
  modelBusy.value = true;
  loreError.value = '';
  try {
    const uploaded = await window.trolly.studio.uploadAsset({
      name: file.name,
      dataBase64: await fileBase64(file),
      kind: 'model',
    });
    if (!draft.value) return;
    draft.value.avatar3d = uploaded.path;
    draft.value.avatarMode = '3d';
    note('3D model attached');
  } catch (err: any) {
    loreError.value = String(err?.message ?? err);
  } finally {
    modelBusy.value = false;
    if (modelInput.value) modelInput.value.value = '';
  }
}

/** Built-ins are read-only, so offer a copy that can take a model and edits. */
function duplicateBook(book: LorebookRecord) {
  draft.value = {
    id: '',
    title: `${book.title} (mine)`,
    tagline: book.tagline,
    era: book.era,
    avatar: book.avatar,
    avatar3d: book.avatar3d ?? '',
    avatarMode: book.avatarMode ?? (book.avatar3d ? '3d' : '2d'),
    story: book.story,
    banter: book.banter ?? '',
    greeting: book.greeting,
    entries: book.entries.map((entry) => ({ keys: entry.keys.join(', '), content: entry.content })),
  };
  loreError.value = '';
}

async function onAvatarPicked(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file || !draft.value) return;
  avatarBusy.value = true;
  loreError.value = '';
  try {
    draft.value.avatar = await readAvatar(file);
  } catch (err: any) {
    loreError.value = String(err?.message ?? err);
  } finally {
    avatarBusy.value = false;
  }
}

async function saveLorebookDraft() {
  if (!draft.value) return;
  loreError.value = '';
  try {
    const saved = await window.trolly.mind.saveLorebook({
      id: draft.value.id || undefined,
      title: draft.value.title,
      tagline: draft.value.tagline,
      era: draft.value.era,
      avatar: draft.value.avatar,
      avatar3d: draft.value.avatar3d || undefined,
      avatarMode: draft.value.avatarMode,
      story: draft.value.story,
      banter: draft.value.banter,
      greeting: draft.value.greeting,
      entries: draft.value.entries
        .map((entry) => ({
          keys: entry.keys.split(',').map((key) => key.trim()).filter(Boolean),
          content: entry.content,
        }))
        .filter((entry) => entry.content.trim()),
    });
    draft.value = null;
    await load();
    selectedBookId.value = saved.id;
    tab.value = 'Lorebooks';
    note('Lorebook saved');
  } catch (err: any) {
    loreError.value = String(err?.message ?? err);
  }
}

async function removeLorebook(book: LorebookRecord) {
  if (!window.confirm(`Delete "${book.title}"? This cannot be undone.`)) return;
  await window.trolly.mind.deleteLorebook(book.id);
  await load();
  selectedBookId.value = BUILT_IN_LOREBOOKS[0]?.id ?? '';
  note('Lorebook deleted');
}

function openBookInStage(book: LorebookRecord) {
  emit('navigate', 'stage');
  window.dispatchEvent(new CustomEvent('trolly:lorebook', { detail: book }));
}

async function copyBookContext(book: LorebookRecord) {
  try {
    await navigator.clipboard.writeText(lorebookSystemContext(book));
    note('Context copied');
  } catch (err: any) {
    loreError.value = String(err?.message ?? err);
  }
}

onMounted(load);
</script>

<template>
  <div class="view">
    <header class="view-head">
      <div>
        <h2>Mind</h2>
        <p class="hint">
          Who the agent is, what it remembers, and the prompts it reuses. Stored as plain
          JSON on this machine, with no cloud and no account.
        </p>
      </div>
      <span v-if="status" class="badge">{{ status }}</span>
    </header>

    <div class="tabs" style="margin-bottom: 14px">
      <button
        v-for="t in TABS"
        :key="t"
        class="tab"
        :class="{ active: tab === t }"
        @click="tab = t"
      >
        {{ t }}
      </button>
    </div>

    <!-- Consciousness -->
    <section v-if="tab === 'Consciousness'" class="panel">
      <h2>Consciousness</h2>
      <p class="hint">
        The persona the agent speaks with. This text is prepended to every conversation, so
        write it like instructions to yourself.
      </p>
      <div class="field">
        <label>Name</label>
        <input v-model="personaName" class="input" placeholder="Trolly" />
      </div>
      <div class="field">
        <label>Persona</label>
        <textarea v-model="personaContent" class="textarea" rows="12" />
      </div>
      <button class="btn primary" @click="savePersona">Save consciousness</button>
      <p v-if="doc.personas.length" class="hint" style="margin-top: 10px">
        Last updated
        {{ new Date(doc.personas[doc.personas.length - 1].updatedAt).toLocaleString() }}
      </p>
    </section>

    <!-- Lorebooks -->
    <section v-if="tab === 'Lorebooks'" class="lore">
      <header class="lore-head">
        <div>
          <h2>Lorebooks</h2>
          <p class="hint">
            Seven ready books, each with a portrait, a story, an opening scene, and world entries.
            Every character is an adult woman and every story stays clean. They are tuned for Trollz's stream:
            flirty, cheeky, fake-menacing banter that drops the moment you say stop. Make your own below.
            World-entry ideas:
            <a class="lore-link" href="https://infiniteworlds.mywikis.wiki/wiki/Main_Page" target="_blank" rel="noreferrer">Infinite Worlds wiki</a>.
          </p>
        </div>
        <button class="btn primary" @click="newBook">New lorebook</button>
      </header>

      <div class="lore-grid">
        <button
          v-for="book in allBooks"
          :key="book.id"
          class="lore-card"
          :class="{ active: selectedBook?.id === book.id }"
          :aria-pressed="selectedBook?.id === book.id"
          @click="selectBook(book)"
        >
          <img v-if="book.avatar" class="lore-thumb" :src="book.avatar" alt="" />
          <span v-else class="lore-thumb lore-thumb-empty">?</span>
          <span class="lore-card-text">
            <span class="lore-era">{{ book.era || 'Original' }}</span>
            <span class="lore-name">{{ book.title }}</span>
            <span class="lore-tagline">{{ book.tagline }}</span>
            <span class="lore-meta">
              {{ book.entries.length }} entries · {{ book.avatar3d ? '2D/3D' : '2D' }}
              <template v-if="isCustom(book)"> · yours</template>
            </span>
          </span>
        </button>
      </div>

      <article v-if="selectedBook" class="panel lore-detail">
        <div class="lore-detail-head">
          <img v-if="selectedBook.avatar" class="lore-portrait" :src="selectedBook.avatar" alt="" />
          <div>
            <div class="lore-era">{{ selectedBook.era || 'Original lorebook' }}</div>
            <h2>{{ selectedBook.title }}</h2>
            <p class="hint">{{ selectedBook.tagline }}</p>
            <div class="lore-badges">
              <span class="badge">2D portrait</span>
              <span class="badge">{{ selectedBook.avatar3d ? '3D model attached' : '3D slot empty' }}</span>
            </div>
          </div>
        </div>

        <h3>The story</h3>
        <p class="lore-story">{{ selectedBook.story }}</p>

        <template v-if="selectedBook.banter">
          <h3>Voice</h3>
          <p class="lore-story">{{ selectedBook.banter }}</p>
        </template>

        <h3>Opening scene</h3>
        <p class="lore-greeting">{{ selectedBook.greeting }}</p>

        <h3>World entries</h3>
        <ul class="lore-entries">
          <li v-for="(entry, index) in selectedBook.entries" :key="index">
            <span v-if="entry.keys.length" class="lore-keys">{{ entry.keys.join(' · ') }}</span>
            <span>{{ entry.content }}</span>
          </li>
        </ul>

        <div class="row" style="margin-top: 14px; flex-wrap: wrap">
          <button class="btn primary" @click="openBookInStage(selectedBook)">Open in Stage</button>
          <button class="btn" @click="copyBookContext(selectedBook)">Copy context</button>
          <button v-if="!isCustom(selectedBook)" class="btn" @click="duplicateBook(selectedBook)">Make it mine</button>
          <template v-if="isCustom(selectedBook)">
            <button class="btn" @click="editBook(selectedBook)">Edit avatar</button>
            <button class="btn" @click="removeLorebook(selectedBook)">Delete</button>
          </template>
        </div>
      </article>

      <section v-if="draft" class="panel lore-editor">
        <h2>{{ draft.id ? 'Edit lorebook' : 'New lorebook' }}</h2>
        <p class="hint">Only you see this. It is saved in mind.json on this machine.</p>

        <div class="lore-avatar-row">
          <img v-if="draft.avatar" class="lore-portrait" :src="draft.avatar" alt="" />
          <div v-else class="lore-portrait lore-thumb-empty">?</div>
          <div class="grow">
            <div class="field">
              <label>Avatar</label>
              <input
                ref="avatarInput"
                class="input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                :disabled="avatarBusy"
                @change="onAvatarPicked"
              />
            </div>
            <div class="field">
              <label>or an https image URL</label>
              <input v-model="draft.avatar" class="input" placeholder="https://…" />
            </div>
          </div>
        </div>

        <div class="field">
          <label>3D model (VRM or GLB, kept in the Studio library)</label>
          <div class="row" style="gap: 8px; flex-wrap: wrap">
            <input
              class="input grow"
              :value="modelFileName(draft.avatar3d)"
              readonly
              placeholder="No 3D model attached"
            />
            <button class="btn sm" type="button" :disabled="modelBusy" @click="modelInput?.click()">
              {{ draft.avatar3d ? 'Replace model' : 'Attach model' }}
            </button>
            <button v-if="draft.avatar3d" class="btn sm" type="button" @click="draft.avatar3d = ''">Remove</button>
          </div>
          <input ref="modelInput" type="file" accept=".vrm,.glb" hidden @change="attachModel" />
        </div>

        <div class="field" style="max-width: 240px">
          <label>Stage opens with</label>
          <select v-model="draft.avatarMode" class="input">
            <option value="2d">2D portrait</option>
            <option value="3d" :disabled="!draft.avatar3d">3D model</option>
          </select>
        </div>

        <div class="row" style="gap: 10px; flex-wrap: wrap">
          <div class="field grow">
            <label>Title</label>
            <input v-model="draft.title" class="input" placeholder="The Glass Orchard" />
          </div>
          <div class="field grow">
            <label>Era</label>
            <input v-model="draft.era" class="input" placeholder="Quiet fantasy" />
          </div>
        </div>

        <div class="field">
          <label>One-line tagline</label>
          <input v-model="draft.tagline" class="input" placeholder="What the book is about in one sentence." />
        </div>

        <div class="field">
          <label>Banter</label>
          <input v-model="draft.banter" class="input" placeholder="How she teases: flirty, deadpan, fake-menacing. Never cruel." />
        </div>

        <div class="field">
          <label>Story</label>
          <textarea v-model="draft.story" class="textarea" rows="5" placeholder="The world, who lives in it, and what is about to change." />
        </div>

        <div class="field">
          <label>Opening scene</label>
          <textarea v-model="draft.greeting" class="textarea" rows="4" placeholder="The first thing the character says when the book opens in Stage." />
        </div>

        <h3>World entries</h3>
        <p class="hint">Keys pull an entry into context when the player mentions them. Comma separated.</p>
        <div v-for="(entry, index) in draft.entries" :key="index" class="lore-entry-row">
          <input v-model="entry.keys" class="input" placeholder="orchard, wren, the door" aria-label="Entry keys" />
          <textarea v-model="entry.content" class="textarea" rows="2" placeholder="What the model should know." aria-label="Entry content" />
          <button class="btn sm" type="button" @click="removeEntry(index)">Remove</button>
        </div>
        <button class="btn sm" type="button" @click="addEntry">Add entry</button>

        <p v-if="loreError" class="error" style="margin-top: 10px">{{ loreError }}</p>
        <div class="row" style="margin-top: 14px">
          <button class="btn primary" @click="saveLorebookDraft">Save lorebook</button>
          <button class="btn" @click="draft = null">Cancel</button>
        </div>
      </section>
    </section>

    <!-- Memories -->
    <section v-if="tab === 'Memories'" class="panel">
      <h2>Long-term memories</h2>
      <p class="hint">Facts the agent should keep between sessions.</p>

      <div class="field">
        <label>Title</label>
        <input v-model="memTitle" class="input" placeholder="What is this about?" />
      </div>
      <div class="field">
        <label>Memory</label>
        <textarea v-model="memContent" class="textarea" rows="4" />
      </div>
      <div class="field">
        <label>Tags (comma separated)</label>
        <input v-model="memTags" class="input" placeholder="work, setup" />
      </div>
      <div class="row">
        <button class="btn primary" @click="saveMemory">
          {{ editingMemory ? 'Update memory' : 'Store memory' }}
        </button>
        <button v-if="editingMemory" class="btn" @click="editingMemory = null">Cancel</button>
      </div>

      <div v-for="m in doc.memories" :key="m.id" class="row" style="margin-top: 10px">
        <div class="grow">
          <div class="name">{{ m.title }}</div>
          <div class="meta">{{ m.content.slice(0, 140) }}</div>
          <div v-if="m.tags.length" style="margin-top: 4px">
            <span v-for="t in m.tags" :key="t" class="badge" style="margin-right: 4px">{{ t }}</span>
          </div>
        </div>
        <button class="btn sm" @click="editMemory(m)">Edit</button>
        <button class="btn sm" @click="removeMemory(m.id)">Forget</button>
      </div>
      <div v-if="!doc.memories.length" class="empty">No memories yet.</div>
    </section>

    <!-- Recipes -->
    <section v-if="tab === 'Recipes'" class="panel">
      <h2>Prompt recipes</h2>
      <p class="hint">Reusable prompts you can drop into the chat without retyping them.</p>

      <div class="field">
        <label>Title</label>
        <input v-model="recTitle" class="input" placeholder="Summarise this" />
      </div>
      <div class="field">
        <label>Prompt</label>
        <textarea v-model="recPrompt" class="textarea" rows="5" />
      </div>
      <div class="row">
        <button class="btn primary" @click="saveRecipe">
          {{ editingRecipe ? 'Update recipe' : 'Save recipe' }}
        </button>
        <button v-if="editingRecipe" class="btn" @click="editingRecipe = null">Cancel</button>
      </div>

      <div v-for="r in doc.recipes" :key="r.id" class="row" style="margin-top: 10px">
        <div class="grow">
          <div class="name">{{ r.title }}</div>
          <div class="meta">{{ r.prompt.slice(0, 140) }}</div>
        </div>
        <button class="btn sm" @click="editRecipe(r)">Edit</button>
        <button class="btn sm" @click="removeRecipe(r.id)">Delete</button>
      </div>
      <div v-if="!doc.recipes.length" class="empty">No recipes yet.</div>
    </section>

    <!-- Preferences -->
    <section v-if="tab === 'Preferences'" class="panel">
      <h2>Preferences</h2>
      <p class="hint">Content preferences for this install only.</p>

      <div class="boundaries">
        <h3>Always enforced</h3>
        <ul>
          <li>Adult mode, MCP connections, and Vault access require a 21+ check.</li>
          <li>After Dark requires every depicted person to be clearly 21 or older.</li>
          <li>Consensual adults only.</li>
          <li>No gore or extreme violence.</li>
          <li>Configured providers and MCP servers receive data you send them.</li>
        </ul>
        <p class="hint">
          These are fixed limits, not settings. They cannot be switched off here.
        </p>
      </div>

      <h3>Adult content</h3>
      <p class="hint">
        Lets the agent answer adult requests directly instead of deflecting. A date-of-birth
        check screens for 21+ eligibility; it is self-reported, not identity verification, and
        the date itself is not stored.
      </p>

      <div v-if="!prefs.ageVerified" class="age-gate">
        <p class="age-title">21+ age check</p>
        <p class="hint">
          Enter your date of birth and confirm you are at least 21. Trolly checks the date in
          memory and does not save it. This is a self-reported age check, not identity verification.
        </p>
        <div class="field age-birth-field">
          <label for="age-birth-date">Date of birth</label>
          <input
            id="age-birth-date"
            v-model="birthDate"
            class="input"
            type="date"
            :max="maxBirthDate"
            required
            aria-describedby="age-birth-date-hint"
          />
          <span id="age-birth-date-hint" class="hint">Required for the 21+ check; not retained.</span>
        </div>
        <div class="row" style="gap: 8px; margin-top: 10px">
          <label class="check">
            <input v-model="confirmAge21" type="checkbox" />
            I confirm I am at least 21.
          </label>
        </div>
        <button
          class="btn primary"
          style="margin-top: 12px"
          :disabled="!confirmAge21 || !birthDate"
          @click="verifyAge"
        >
          Verify 21+ age
        </button>
      </div>

      <template v-else>
        <div class="row" style="gap: 10px">
          <span class="badge">21+ verified</span>
          <span v-if="prefs.verifiedAt" class="hint">
            {{ new Date(prefs.verifiedAt).toLocaleString() }}
          </span>
        </div>

        <div class="row" style="margin-top: 14px; gap: 10px">
          <button
            class="btn"
            :class="{ primary: prefs.adultContent }"
            @click="toggleAdultContent(!prefs.adultContent)"
          >
            {{ prefs.adultContent ? 'Adult content: ON' : 'Adult content: OFF' }}
          </button>
          <button class="btn" @click="resetVerification">Clear 21+ check</button>
        </div>
      </template>

      <p v-if="prefsError" class="error" style="margin-top: 10px">{{ prefsError }}</p>
    </section>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  width: fit-content;
}
.tab {
  padding: 5px 15px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-dim);
  font-size: 12px;
  cursor: pointer;
}
.tab.active {
  background: var(--accent);
  color: #17110a;
  font-weight: 600;
}
.field {
  margin: 12px 0;
}
.boundaries {
  padding: 12px 14px;
  margin-bottom: 18px;
  background: linear-gradient(90deg, var(--accent-glow), transparent 42%), var(--bg-panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}
.boundaries h3 {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--accent);
}
.boundaries ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: var(--text-dim);
  line-height: 1.7;
}
.age-gate {
  padding: 14px;
  margin-top: 12px;
  background: var(--bg-panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}
.age-title {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
}
.age-birth-field {
  max-width: 320px;
  margin: 12px 0 0;
}
.age-birth-field .input {
  width: 100%;
}
.check {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--text-dim);
  cursor: pointer;
}
.error {
  color: var(--danger);
  font-size: 12.5px;
}
.lore-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.lore-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
  margin: 16px 0 20px;
}
.lore-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  text-align: left;
  padding: 10px;
  background: var(--bg-panel);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
}
.lore-card:hover {
  border-color: var(--line);
  transform: translateY(-1px);
}
.lore-card.active {
  border-color: var(--accent-dim);
  box-shadow: 0 0 0 1px var(--accent-glow), 0 8px 26px rgba(0, 0, 0, 0.35), 0 0 22px var(--accent-glow);
}
.lore-thumb {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  object-fit: cover;
  flex: none;
  border: 1px solid var(--line);
}
.lore-thumb-empty {
  display: grid;
  place-items: center;
  color: var(--text-faint);
  font-size: 20px;
  background: var(--bg-raised);
}
.lore-card-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.lore-era {
  font-size: 10.5px;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--accent);
}
.lore-name {
  font-weight: 650;
  font-size: 14px;
  color: var(--text);
}
.lore-tagline {
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.lore-meta {
  font-size: 11px;
  color: var(--text-faint);
  margin-top: 3px;
}
.lore-detail {
  margin-top: 6px;
}
.lore-detail-head {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 14px;
}
.lore-badges {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}
.lore-portrait {
  width: 88px;
  height: 88px;
  border-radius: 14px;
  object-fit: cover;
  border: 1px solid var(--line);
  flex: none;
}
.lore-detail h2 {
  margin: 2px 0 4px;
}
.lore-detail h3 {
  margin: 18px 0 6px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
}
.lore-story,
.lore-greeting {
  margin: 0;
  color: var(--text);
  line-height: 1.65;
  white-space: pre-line;
}
.lore-greeting {
  padding: 10px 12px;
  border-left: 2px solid var(--accent-dim);
  background: var(--accent-glow);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}
.lore-entries {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.lore-entries li {
  padding: 8px 10px;
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  color: var(--text-dim);
  line-height: 1.55;
}
.lore-keys {
  display: block;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--accent);
  margin-bottom: 3px;
}
.lore-editor {
  margin-top: 16px;
}
.lore-avatar-row {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-top: 10px;
}
.lore-avatar-row .field {
  margin: 0 0 10px;
}
.lore-entry-row {
  display: grid;
  grid-template-columns: 220px 1fr auto;
  gap: 8px;
  align-items: start;
  margin-bottom: 8px;
}
.lore-link {
  color: var(--accent);
}
@media (max-width: 900px) {
  .lore-entry-row {
    grid-template-columns: 1fr;
  }
}
.field label {
  display: block;
  margin-bottom: 5px;
  font-size: 11.5px;
  color: var(--text-dim);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.input,
.textarea {
  width: 100%;
  padding: 8px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
}
.textarea {
  resize: vertical;
  line-height: 1.55;
}
</style>
