<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

import hermesPet from '../assets/pets/hermes-pet.png';
import { setAdultMode } from '../lib/mode';

/**
 * Ambient familiars for the stream.
 *
 * They hatch in, then drift and bob on their own. They never follow the mouse
 * and never lip-sync; motion is decoration. Each click is the real purpose.
 */
const hatched = ref(false);
let hatchTimer = 0;

function cleanNow() {
  void setAdultMode(false);
}

function codexSecondOpinion() {
  window.dispatchEvent(new CustomEvent('trolly:navigate', { detail: 'stage' }));
  window.dispatchEvent(
    new CustomEvent('trolly:resume-task', {
      detail:
        'Second opinion: review the change I just described. Name the highest-risk bug first, then one smaller fix, and keep it under 150 words.',
    }),
  );
}

function opencodeLane() {
  window.dispatchEvent(new CustomEvent('trolly:provider', { detail: 'opencode' }));
}

onMounted(() => {
  hatchTimer = window.setTimeout(() => {
    hatched.value = true;
  }, 140);
});

onBeforeUnmount(() => window.clearTimeout(hatchTimer));
</script>

<template>
  <div class="pet-layer" :class="{ hatched }" role="group" aria-label="Floating helpers">
    <button
      class="float-pet drift drift-a"
      type="button"
      title="Hermes: switch to Clean now"
      aria-label="Hermes pet: switch to Clean now"
      @click="cleanNow"
    >
      <span class="pet-body">
        <span class="pet-art">
          <img class="pet-hermes" :src="hermesPet" alt="" />
        </span>
      </span>
      <span class="pet-label">Hermes · Clean now</span>
    </button>

    <button
      class="float-pet drift drift-b"
      type="button"
      title="Codex: drop a second-opinion review into the Stage"
      aria-label="Codex pet: drop a second-opinion review into the Stage"
      @click="codexSecondOpinion"
    >
      <span class="pet-body">
        <span class="pet-art">
          <svg class="pet-svg pet-codex" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="13" y="18" width="38" height="32" rx="10" fill="#182430" stroke="#7cc7ff" stroke-width="2.5" />
            <circle cx="26" cy="33" r="3.4" fill="#d6f0ff" />
            <circle cx="38" cy="33" r="3.4" fill="#d6f0ff" />
            <path d="M27 42h10" stroke="#7cc7ff" stroke-width="2.4" stroke-linecap="round" />
            <path d="M32 18V10" stroke="#7cc7ff" stroke-width="2.4" stroke-linecap="round" />
            <circle cx="32" cy="8" r="2.6" fill="#ffd21a" />
          </svg>
        </span>
      </span>
      <span class="pet-label">Codex · Second opinion</span>
    </button>

    <button
      class="float-pet drift drift-c"
      type="button"
      title="OpenCode: switch the provider to OpenCode via OmniRoute"
      aria-label="OpenCode pet: switch the provider to OpenCode via OmniRoute"
      @click="opencodeLane"
    >
      <span class="pet-body">
        <span class="pet-art">
          <svg class="pet-svg pet-opencode" viewBox="0 0 64 64" aria-hidden="true">
            <path
              d="M16 24a16 16 0 0 1 32 0v25l-6-4-5 4-5-4-5 4-5-4-6 4z"
              fill="#2a1f14"
              stroke="#ffd21a"
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <rect x="24" y="28" width="5" height="7" rx="1.5" fill="#ffd21a" />
            <rect x="35" y="28" width="5" height="7" rx="1.5" fill="#ffd21a" />
            <rect class="pet-cursor" x="28" y="41" width="8" height="3" rx="1.5" fill="#ff5545" />
          </svg>
        </span>
      </span>
      <span class="pet-label">OpenCode · Switch lane</span>
    </button>
  </div>
</template>

<style scoped>
.pet-layer {
  position: fixed;
  inset: auto 0 0 0;
  height: 172px;
  z-index: 30;
  pointer-events: none;
  overflow: hidden;
}
.pet-layer .float-pet {
  position: absolute;
  right: auto;
  bottom: 8px;
  left: 2%;
  padding: 0;
  border: none;
  background: transparent;
  pointer-events: auto;
  animation: pet-drift 46s ease-in-out infinite alternate;
}
.pet-body {
  display: block;
  animation: pet-bob 4.6s ease-in-out infinite;
}
.pet-art {
  display: block;
  transform: scale(0.2);
  opacity: 0;
  transition: transform 0.55s cubic-bezier(0.2, 1.6, 0.4, 1), opacity 0.35s ease;
}
.hatched .pet-art {
  transform: scale(1);
  opacity: 1;
}
.pet-hermes {
  display: block;
  width: 64px;
  height: 64px;
  object-fit: contain;
  filter: drop-shadow(0 10px 14px rgba(0, 0, 0, 0.45));
}
.pet-svg {
  display: block;
  width: 58px;
  height: 58px;
}
.pet-codex {
  filter: drop-shadow(0 0 10px rgba(124, 199, 255, 0.35));
}
.pet-opencode {
  filter: drop-shadow(0 0 10px rgba(255, 210, 26, 0.3));
}
.pet-cursor {
  animation: pet-cursor 1.1s steps(2) infinite;
}
.pet-label {
  position: absolute;
  left: 50%;
  bottom: -16px;
  transform: translateX(-50%);
  padding: 3px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(21, 18, 15, 0.94);
  color: var(--text-dim);
  font: 600 10px var(--mono);
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}
.float-pet:hover .pet-label,
.float-pet:focus-visible .pet-label {
  opacity: 1;
}
.drift-a {
  bottom: 10px;
}
.drift-b {
  bottom: 26px;
  animation-duration: 61s;
  animation-delay: -14s;
}
.drift-c {
  bottom: 4px;
  animation-duration: 53s;
  animation-delay: -31s;
}
@keyframes pet-drift {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(calc(100vw - 200px));
  }
}
@keyframes pet-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-9px);
  }
}
@keyframes pet-cursor {
  50% {
    opacity: 0;
  }
}
@media (max-width: 900px) {
  .pet-layer {
    display: none;
  }
}
</style>
