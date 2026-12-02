<script setup lang="ts">
/**
 * Stage scenery backdrop.
 *
 * Renders a world's scenery behind the character. The 2D mode draws layered
 * parallax bands on a canvas; the 3D mode stands in a simplified lit volume
 * with fog, a horizon, and a ground plane. The same scenery record drives
 * both, so switching modes never changes the world's identity.
 */
import { onMounted, ref, watch } from 'vue';

import { buildScenery, type Scenery } from '../lib/scenery';

const props = withDefaults(defineProps<{
  worldId?: string;
  variant?: number;
  mode?: '2d' | '3d';
}>(), { worldId: '', variant: 0, mode: '2d' });

const emit = defineEmits<{ (event: 'ready', scenery: Scenery): void }>();

const canvasEl = ref<HTMLCanvasElement | null>(null);
const scenery = ref<Scenery>(buildScenery(props.worldId || 'stage', props.variant));
const parallax = ref(0);

function draw() {
  const element = canvasEl.value;
  const scene = scenery.value;
  if (!element) return;
  const context = element.getContext('2d');
  if (!context) return;

  const width = element.width;
  const height = element.height;
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, scene.sky[0]);
  gradient.addColorStop(1, scene.sky[1]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  const horizonY = height * 0.58;
  const glow = context.createRadialGradient(width / 2, horizonY, 0, width / 2, horizonY, width * 0.62);
  glow.addColorStop(0, scene.horizon);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.globalAlpha = 0.45;
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = 1;

  for (const layer of scene.layers) {
    if (layer.kind === 'sky') continue;
    const offset = parallax.value * layer.parallax * 130;
    const baseY = height * layer.y;
    const bandHeight = height * layer.height;
    context.fillStyle = layer.color;
    context.beginPath();
    context.moveTo(-40 + offset, height);
    context.lineTo(-40 + offset, baseY);
    const segments = 24;
    for (let index = 0; index <= segments; index += 1) {
      const x = -40 + offset + ((width + 80) * index) / segments;
      const wave = Math.sin((index / segments) * Math.PI * 3 + (layer.seed % 7)) * bandHeight * 0.22;
      context.lineTo(x, baseY + wave);
    }
    context.lineTo(width + 40 + offset, height);
    context.closePath();
    context.fill();
  }

  const props2 = scene.props;
  for (let index = 0; index < props2.count; index += 1) {
    const jitter = ((props2.seed + index * 2654435761) % 1000) / 1000;
    const x = (index + 0.5 + (jitter - 0.5) * 0.6) * (width / props2.count);
    const baseY = height * 0.92;
    const heightPx = height * (0.12 + jitter * 0.18);
    context.strokeStyle = props2.color;
    context.lineWidth = Math.max(2, heightPx * 0.07);
    context.beginPath();
    if (props2.kind === 'tree' || props2.kind === 'mast' || props2.kind === 'gantry') {
      context.moveTo(x, baseY);
      context.lineTo(x, baseY - heightPx);
    } else {
      context.moveTo(x - heightPx * 0.13, baseY);
      context.lineTo(x, baseY - heightPx);
      context.lineTo(x + heightPx * 0.13, baseY);
    }
    context.stroke();
  }
}

function onPointerMove(event: PointerEvent) {
  const element = canvasEl.value;
  if (!element) return;
  const rect = element.getBoundingClientRect();
  parallax.value = (event.clientX - rect.left) / rect.width - 0.5;
}

watch(
  () => [props.worldId, props.variant] as const,
  () => {
    scenery.value = buildScenery(props.worldId || 'stage', props.variant);
    emit('ready', scenery.value);
    requestAnimationFrame(draw);
  },
);

watch(parallax, () => {
  if (props.mode === '2d') requestAnimationFrame(draw);
});

onMounted(() => {
  scenery.value = buildScenery(props.worldId || 'stage', props.variant);
  emit('ready', scenery.value);
  requestAnimationFrame(draw);
});
</script>

<template>
  <div class="scenery" :style="{ background: `linear-gradient(${scenery.sky[0]}, ${scenery.sky[1]})` }">
    <canvas
      v-if="mode === '2d'"
      ref="canvasEl"
      width="1280"
      height="720"
      class="scenery-canvas"
      @pointermove="onPointerMove"
    />
    <div
      v-else
      class="scenery-3d"
      :style="{
        '--scenery-ambient': scenery.ambient,
        '--scenery-key': scenery.key,
        '--scenery-horizon': scenery.horizon,
        '--scenery-fog': String(scenery.fog),
        '--scenery-intensity': String(scenery.intensity),
      }"
    >
      <div class="scenery-3d-horizon" />
      <div class="scenery-3d-ground" />
      <div class="scenery-3d-fog" />
    </div>
  </div>
</template>

<style scoped>
.scenery { position: absolute; inset: 0; overflow: hidden; }
.scenery-canvas { width: 100%; height: 100%; display: block; }
.scenery-3d { position: absolute; inset: 0; }
.scenery-3d-horizon {
  position: absolute; left: -20%; right: -20%; top: 34%; height: 30%;
  background: var(--scenery-horizon); filter: blur(30px); opacity: 0.7;
}
.scenery-3d-ground {
  position: absolute; inset: 58% 0 0 0;
  background: linear-gradient(180deg, rgba(0,0,0,0.5), rgba(0,0,0,0.95));
}
.scenery-3d-fog {
  position: absolute; inset: 38% 0 42% 0;
  background: var(--scenery-ambient); filter: blur(46px); opacity: var(--scenery-fog);
}
</style>
