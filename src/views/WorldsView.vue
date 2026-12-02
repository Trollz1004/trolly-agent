<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import type { WorldAsset, WorldDoc } from '../env';
import { mixHex } from '../lib/scenery';

const worlds = ref<WorldDoc[]>([]);
const selectedId = ref('');
const error = ref('');
const busy = ref(false);
const status = ref('');
const mode = ref<'2d' | '3d'>('2d');
const variant = ref(0);
const backends = ref<{ id: string; online: boolean; detail: string; models: string[] }[]>([]);
const backend = ref('');
const canvas = ref<HTMLCanvasElement | null>(null);
const parallax = ref(0);

const selected = computed<WorldDoc | undefined>(() =>
  worlds.value.find((entry: WorldDoc) => entry.world.id === selectedId.value) ?? worlds.value[0]);

async function refreshBackends() {
  try {
    backends.value = await window.trolly.media.backends();
    if (!backend.value) {
      const online = backends.value.find((item) => item.online);
      backend.value = online?.id ?? 'comfyui';
    }
  } catch {
    backends.value = [];
  }
}

async function refresh() {
  error.value = '';
  try {
    worlds.value = await window.trolly.worlds.list();
    if (!selectedId.value && worlds.value.length) selectedId.value = worlds.value[0].world.id;
  } catch (err: any) {
    error.value = String(err?.message ?? err);
  }
}

async function rollScenery() {
  if (!selected.value) return;
  error.value = '';
  try {
    variant.value += 1;
    await window.trolly.worlds.scenery(selected.value.world.id, variant.value);
    await refresh();
  } catch (err: any) {
    error.value = String(err?.message ?? err);
  }
}

async function generateStarters() {
  if (!selected.value) return;
  error.value = '';
  busy.value = true;
  status.value = 'Rendering three stills and one clip...';
  try {
    const lorebook = selected.value.world.lorebooks[0];
    if (!lorebook) throw new Error('This world has no lorebook.');
    const result = await window.trolly.worlds.generateStarters({
      worldId: selected.value.world.id,
      lorebookId: lorebook.id,
      backend: backend.value,
    });
    const images = result.assets.filter((asset) => asset.kind === 'image').length;
    const clips = result.assets.filter((asset) => asset.kind === 'video').length;
    status.value = `Rendered ${images} stills and ${clips} clip for ${lorebook.subject.name}.`;
    await refresh();
  } catch (err: any) {
    error.value = String(err?.message ?? err);
    status.value = '';
  } finally {
    busy.value = false;
  }
}

/** Starter assets for the selected lorebook, in display order. */
const starters = computed(() => {
  const lorebook = selected.value?.world.lorebooks?.[0];
  if (!lorebook) return [];
  const assets: WorldAsset[] = selected.value?.assets ?? [];
  const images = [0, 1, 2]
    .map((index) => assets.find((asset) => asset.kind === 'image' && asset.index === index))
    .filter((asset): asset is WorldAsset => Boolean(asset));
  const clip = assets.find((asset) => asset.kind === 'video');
  return clip ? [...images, clip] : images;
});

/** Draw the 2D scenery: layered bands with parallax from pointer position. */
function drawScenery() {
  const element = canvas.value;
  const scenery = selected.value?.scenery;
  if (!element || !scenery) return;
  const context = element.getContext('2d');
  if (!context) return;

  const width = element.width;
  const height = element.height;
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, scenery.sky[0]);
  gradient.addColorStop(1, scenery.sky[1]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  const horizonY = height * 0.58;
  const glow = context.createRadialGradient(width / 2, horizonY, 0, width / 2, horizonY, width * 0.6);
  glow.addColorStop(0, scenery.horizon);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.globalAlpha = 0.5;
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = 1;

  for (const layer of scenery.layers) {
    if (layer.kind === 'sky') continue;
    const offset = parallax.value * layer.parallax * 120;
    const baseY = height * layer.y;
    const bandHeight = height * layer.height;
    context.fillStyle = layer.color;
    context.beginPath();
    context.moveTo(-40 + offset, height);
    context.lineTo(-40 + offset, baseY);
    const segments = 24;
    for (let index = 0; index <= segments; index += 1) {
      const x = -40 + offset + ((width + 80) * index) / segments;
      const wave = Math.sin((index / segments) * Math.PI * 3 + layer.seed % 7) * bandHeight * 0.22;
      context.lineTo(x, baseY + wave);
    }
    context.lineTo(width + 40 + offset, height);
    context.closePath();
    context.fill();
  }

  // Foreground props, evenly spread with a deterministic jitter.
  const props = scenery.props;
  for (let index = 0; index < props.count; index += 1) {
    const jitter = ((props.seed + index * 2654435761) % 1000) / 1000;
    const x = (index + 0.5 + (jitter - 0.5) * 0.6) * (width / props.count);
    const baseY = height * 0.9;
    const heightPx = height * (0.14 + jitter * 0.16);
    context.strokeStyle = props.color;
    context.lineWidth = Math.max(2, heightPx * 0.06);
    context.beginPath();
    if (props.kind === 'tree' || props.kind === 'mast' || props.kind === 'gantry') {
      context.moveTo(x, baseY);
      context.lineTo(x, baseY - heightPx);
    } else {
      context.moveTo(x - heightPx * 0.12, baseY);
      context.lineTo(x, baseY - heightPx);
      context.lineTo(x + heightPx * 0.12, baseY);
    }
    context.stroke();
  }
}

function onPointerMove(event: PointerEvent) {
  const element = canvas.value;
  if (!element) return;
  const rect = element.getBoundingClientRect();
  parallax.value = (event.clientX - rect.left) / rect.width - 0.5;
}

watch(selected, () => {
  variant.value = 0;
  requestAnimationFrame(drawScenery);
});

watch([mode, parallax], () => {
  if (mode.value === '2d') requestAnimationFrame(drawScenery);
});

onMounted(async () => {
  await refreshBackends();
  await refresh();
  requestAnimationFrame(drawScenery);
});
</script>

<template>
  <div class="view worlds-view">
    <div class="worlds-grid">
      <aside class="worlds-list panel">
        <div class="worlds-list-head">
          <strong>Infinite worlds</strong>
          <button class="btn sm" type="button" @click="refresh">Refresh</button>
        </div>
        <button
          v-for="entry in worlds"
          :key="entry.world.id"
          class="worlds-item"
          :class="{ active: entry.world.id === selected?.world.id }"
          type="button"
          @click="selectedId = entry.world.id"
        >
          <span class="worlds-item-title">{{ entry.world.title }}</span>
          <span class="worlds-item-desc">{{ entry.world.description }}</span>
          <span class="worlds-item-meta">
            {{ entry.world.lorebooks.length }} lorebook{{ entry.world.lorebooks.length === 1 ? '' : 's' }}
            · {{ entry.assets.length }} asset{{ entry.assets.length === 1 ? '' : 's' }}
          </span>
        </button>
        <p v-if="!worlds.length" class="worlds-empty">No worlds yet.</p>
      </aside>

      <section v-if="selected" class="worlds-main">
        <div class="worlds-stage panel">
          <div class="worlds-stage-head">
            <div>
              <h2>{{ selected.world.title }}</h2>
              <p class="worlds-objective">{{ selected.world.objective }}</p>
            </div>
            <div class="worlds-stage-actions">
              <span v-if="backends.find((b) => b.id === backend)?.detail" class="backend-detail">
                {{ backends.find((b) => b.id === backend)?.detail }}
              </span>
              <div class="mode-switch">
                <button class="mode-btn" :class="{ active: mode === '2d' }" type="button" @click="mode = '2d'">2D</button>
                <button class="mode-btn" :class="{ active: mode === '3d' }" type="button" @click="mode = '3d'">3D</button>
              </div>
              <select v-if="backends.length" v-model="backend" class="chip backend-picker" aria-label="Media backend">
                <option v-for="item in backends" :key="item.id" :value="item.id">
                  {{ item.id }}{{ item.online ? '' : ' (offline)' }}
                </option>
              </select>
              <button class="btn sm" type="button" @click="rollScenery">Roll scenery</button>
              <button class="btn sm primary" type="button" :disabled="busy" @click="generateStarters">
                {{ busy ? 'Rendering...' : 'Generate starters' }}
              </button>
            </div>
          </div>

          <div class="worlds-scenery" :style="{ background: `linear-gradient(${selected.scenery.sky[0]}, ${selected.scenery.sky[1]})` }">
            <canvas
              v-if="mode === '2d'"
              ref="canvas"
              width="960"
              height="540"
              class="worlds-canvas"
              @pointermove="onPointerMove"
            />
            <div v-else class="worlds-scenery-3d" :style="{ '--scenery-ambient': selected.scenery.ambient, '--scenery-key': selected.scenery.key }">
              <div class="worlds-horizon" :style="{ background: selected.scenery.horizon }" />
              <div class="worlds-ground" />
              <div class="worlds-fog" :style="{ opacity: selected.scenery.fog }" />
              <span class="worlds-3d-label">
                3D stage · {{ selected.scenery.id }}
              </span>
            </div>
          </div>

          <dl class="worlds-meta">
            <div><dt>Style</dt><dd>{{ selected.world.stylePreset }}</dd></div>
            <div><dt>Victory</dt><dd>{{ selected.world.victory }}</dd></div>
            <div><dt>Defeat</dt><dd>{{ selected.world.defeat }}</dd></div>
            <div><dt>First action</dt><dd>{{ selected.world.firstAction }}</dd></div>
          </dl>
        </div>

        <div class="panel worlds-lore">
          <div class="worlds-list-head">
            <strong>Lorebooks</strong>
            <span class="worlds-status">{{ status }}</span>
          </div>
          <article v-for="lorebook in selected.world.lorebooks" :key="lorebook.id" class="lorebook">
            <header class="lorebook-head">
              <strong>{{ lorebook.subject.name }}</strong>
              <span class="lorebook-tags">
                <span v-for="keyword in lorebook.keywords" :key="keyword" class="lorebook-tag">{{ keyword }}</span>
              </span>
            </header>
            <p class="lorebook-subject">
              {{ lorebook.subject.age }} year old {{ lorebook.subject.ethnicity }} woman ·
              {{ lorebook.subject.hair }} · {{ lorebook.subject.eyes }} eyes
            </p>
            <p class="lorebook-content">{{ lorebook.content }}</p>
          </article>

          <div class="worlds-starters">
            <div v-for="asset in starters" :key="`${asset.kind}-${asset.index}`" class="starter">
              <video v-if="asset.kind === 'video'" :src="asset.url" controls muted loop class="starter-media" />
              <img v-else :src="asset.url" :alt="`Still ${asset.index + 1}`" class="starter-media" />
              <span class="starter-label">{{ asset.kind === 'video' ? 'Clip' : `Still ${asset.index + 1}` }}</span>
            </div>
            <p v-if="!starters.length" class="worlds-empty">
              No starters yet. Generate them to see this lorebook's woman in three stills and one clip.
            </p>
          </div>
        </div>
      </section>
    </div>
    <p v-if="error" class="worlds-error">{{ error }}</p>
  </div>
</template>

<style scoped>
.worlds-view { padding: 16px; overflow-y: auto; }
.worlds-grid { display: grid; grid-template-columns: 264px 1fr; gap: 14px; align-items: start; }
.worlds-list { display: flex; flex-direction: column; gap: 6px; padding: 12px; }
.worlds-list-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px; }
.worlds-list-head strong { font-size: 13px; }
.worlds-item {
  display: flex; flex-direction: column; gap: 3px; text-align: left;
  padding: 9px 10px; border-radius: var(--radius-sm);
  border: 1px solid var(--line-soft); background: var(--bg-raised);
}
.worlds-item:hover { border-color: var(--line); }
.worlds-item.active { border-color: var(--accent-dim); background: var(--accent-glow); }
.worlds-item-title { font-weight: 650; font-size: 13px; }
.worlds-item-desc { font-size: 11px; color: var(--text-dim); line-height: 1.5; }
.worlds-item-meta { font-size: 10px; color: var(--text-faint); font-family: var(--mono); }
.worlds-empty { font-size: 12px; color: var(--text-faint); padding: 8px 2px; }
.worlds-main { display: flex; flex-direction: column; gap: 14px; }
.worlds-stage { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.worlds-stage-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.worlds-stage-head h2 { margin: 0 0 3px; font-size: 16px; }
.worlds-objective { margin: 0; font-size: 12px; color: var(--text-dim); }
.worlds-stage-actions { display: flex; gap: 8px; align-items: center; }
.worlds-scenery { position: relative; border-radius: var(--radius); overflow: hidden; aspect-ratio: 16 / 9; border: 1px solid var(--line-soft); }
.worlds-canvas { width: 100%; height: 100%; display: block; }
.worlds-scenery-3d { position: absolute; inset: 0; overflow: hidden; }
.worlds-horizon { position: absolute; left: -20%; right: -20%; top: 38%; height: 26%; filter: blur(26px); opacity: 0.75; }
.worlds-ground { position: absolute; inset: 60% 0 0 0; background: linear-gradient(180deg, rgba(0,0,0,0.55), rgba(0,0,0,0.94)); }
.worlds-fog { position: absolute; inset: 40% 0 40% 0; background: var(--scenery-ambient); filter: blur(40px); }
.worlds-3d-label { position: absolute; left: 10px; bottom: 8px; font: 500 11px var(--mono); color: var(--text-dim); }
.worlds-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin: 0; }
.worlds-meta div { border-left: 2px solid var(--accent-dim); padding-left: 9px; }
.worlds-meta dt { font-size: 10px; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-faint); }
.worlds-meta dd { margin: 3px 0 0; font-size: 12px; color: var(--text); line-height: 1.5; }
.worlds-lore { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.worlds-status { font-size: 11px; color: var(--accent); }
.backend-picker { padding: 5px 8px; }
.backend-detail { font: 500 10px var(--mono); color: var(--text-faint); }
.lorebook { border: 1px solid var(--line-soft); border-radius: var(--radius-sm); padding: 11px; background: var(--bg-raised); }
.lorebook-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.lorebook-tags { display: flex; gap: 5px; flex-wrap: wrap; }
.lorebook-tag { font: 500 10px var(--mono); color: var(--accent); background: var(--accent-glow); padding: 2px 7px; border-radius: 999px; }
.lorebook-subject { margin: 6px 0 0; font-size: 12px; color: var(--text-dim); }
.lorebook-content { margin: 7px 0 0; font-size: 12px; color: var(--text); line-height: 1.6; }
.worlds-starters { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.starter { display: flex; flex-direction: column; gap: 5px; }
.starter-media { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--line-soft); background: var(--bg-panel); }
.starter-label { font: 500 10px var(--mono); color: var(--text-faint); }
.worlds-error { margin-top: 12px; color: var(--danger); font-size: 12px; }
</style>
