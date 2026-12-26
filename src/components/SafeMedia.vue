<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  src: string;
  kind?: 'image' | 'video';
  alt?: string;
  controls?: boolean;
  autoplay?: boolean;
  loop?: boolean;
  /** True only when the local safety check passed this exact file. */
  reviewed?: boolean;
}>(), { kind: 'image', alt: 'Generated media', controls: true, autoplay: false, loop: false, reviewed: false });

/** Unchecked media is not even mounted, so video cannot autoplay. */
const protectedNow = computed(() => !props.reviewed);
</script>

<template>
  <div class="safe-media" :class="{ covered: protectedNow }">
    <div v-if="protectedNow" class="safe-media-cover" role="status">
      <strong>Preview hidden</strong>
      <span>This {{ props.kind }} was not checked</span>
      <small>The file stays on this computer</small>
    </div>
    <video
      v-else-if="props.kind === 'video'"
      class="safe-media-content"
      :src="props.src"
      :controls="props.controls"
      :autoplay="props.autoplay"
      :loop="props.loop"
      muted
    />
    <img v-else class="safe-media-content" :src="props.src" :alt="props.alt" />
  </div>
</template>

<style scoped>
.safe-media { position: relative; width: 100%; min-height: 92px; overflow: hidden; border-radius: var(--radius-sm); }
.safe-media-content { display: block; width: 100%; max-width: 100%; border-radius: var(--radius-sm); }
.safe-media.covered { display: grid; place-items: center; min-height: 116px; border: 1px solid var(--line); background: radial-gradient(circle at 50% 0%, #35291b, var(--bg-raised) 72%); }
.safe-media-cover { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 18px; text-align: center; color: var(--text); }
.safe-media-cover strong { font-size: 13px; letter-spacing: .04em; }
.safe-media-cover span { font: 10px var(--mono); color: var(--accent); text-transform: uppercase; }
.safe-media-cover small { color: var(--text-dim); font-size: 11px; }
</style>
