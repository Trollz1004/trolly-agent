<script setup lang="ts">
import { computed, ref } from 'vue';

/**
 * One window, every official lane.
 *
 * The same desktop app hosts the GitHub app, Claude, Freebuff and the OpenBot
 * controller GUI as embedded panes, and hands 3D creation to the Studio — the
 * only place anything gets made. Model lanes sit on OmniRoute, which is already
 * this app's provider endpoint.
 */

interface HubPane {
  id: string;
  label: string;
  kind: 'gui' | 'studio';
  url: string;
  note: string;
}

const emit = defineEmits<{ (event: 'navigate', view: 'stage'): void }>();

/**
 * The preload bridge is the reliable tell. A Chromium shell can carry "Electron"
 * in its UA while having no webview support, which would render a blank pane.
 */
const isElectron = typeof window !== 'undefined' && Boolean((window as unknown as { trolly?: unknown }).trolly);

const openBotUrl = ref(localStorage.getItem('trolly-openbot-gui') ?? 'http://127.0.0.1:8080');
const omniRoute =
  (import.meta.env.VITE_OMNIROUTE_URL as string | undefined) ?? 'http://192.168.0.15:20128/v1';

const panes = computed<HubPane[]>(() => [
  {
    id: 'claude',
    label: 'Claude web',
    kind: 'gui',
    url: 'https://claude.ai/new',
    note: 'Claude web. Scripted and API work runs on the Claude console lane below, not on this tab',
  },
  {
    id: 'github',
    label: 'GitHub',
    kind: 'gui',
    url: 'https://github.com/notifications',
    note: 'Issues, PRs and reviews without leaving the app',
  },
  {
    id: 'freebuff',
    label: 'Freebuff',
    kind: 'gui',
    url: 'https://freebuff.com',
    note: 'Freebuff GUI',
  },
  {
    id: 'openbot',
    label: 'OpenBot',
    kind: 'gui',
    url: openBotUrl.value,
    note: 'OpenBot controller GUI on the LAN — set the robots address below',
  },
  {
    id: 'studio',
    label: '3D Studio',
    kind: 'studio',
    url: '',
    note: 'Creation happens in the Studio. Nothing is authored anywhere else.',
  },
]);

// Start on the Studio tab: no remote page loads until a lane is chosen.
const activeId = ref<string>('studio');
const active = computed<HubPane>(() => panes.value.find((pane) => pane.id === activeId.value) ?? panes.value[0]);

function saveOpenBot(event: Event) {
  openBotUrl.value = (event.target as HTMLInputElement).value.trim() || 'http://127.0.0.1:8080';
  localStorage.setItem('trolly-openbot-gui', openBotUrl.value);
}
</script>

<template>
  <section class="hub">
    <header class="hub-tabs" role="tablist">
      <button
        v-for="pane in panes"
        :key="pane.id"
        class="hub-tab"
        :class="{ active: pane.id === activeId }"
        role="tab"
        :aria-selected="pane.id === activeId"
        @click="activeId = pane.id"
      >
        {{ pane.label }}
      </button>
      <span class="hub-route">
        claude console: ANTHROPIC_API_KEY · lanes via OmniRoute · {{ omniRoute }}
      </span>
    </header>

    <div class="hub-body">
      <template v-if="active.kind === 'studio'">
        <div class="hub-studio">
          <p class="hub-studio-note">{{ active.note }}</p>
          <button class="hub-studio-open" @click="emit('navigate', 'stage')">Open the 3D Studio</button>
        </div>
      </template>

      <template v-else-if="isElectron">
        <!-- Electron webview: real sessions, real cookies, one window. -->
        <component is="webview" :key="active.id" :src="active.url" class="hub-frame" />
      </template>

      <div v-else class="hub-blocked">
        <p>{{ active.label }} is embedded only in the desktop app.</p>
        <p class="hub-blocked-sub">
          This browser preview cannot embed it (the site sets <code>X-Frame-Options</code>). Launch the
          app window to use the lane.
        </p>
        <p class="hub-note">{{ active.note }}</p>
      </div>

      <footer v-if="active.id === 'openbot'" class="hub-foot">
        <label>
          Robot GUI address
          <input :value="openBotUrl" type="text" spellcheck="false" @change="saveOpenBot" />
        </label>
        <p class="hub-note">{{ active.note }}</p>
      </footer>
    </div>
  </section>
</template>

<style scoped>
.hub {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.hub-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
}

.hub-tab {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted, #9a958c);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.hub-tab:hover {
  color: #f2ede4;
}

.hub-tab.active {
  color: #f8f4ec;
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.14);
}

.hub-route {
  margin-left: auto;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted, #7c776e);
}

.hub-body {
  position: relative;
  flex: 1;
  min-height: 0;
}

.hub-frame {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
  background: #0c0b09;
}

.hub-blocked {
  display: grid;
  place-content: center;
  gap: 8px;
  height: 100%;
  padding: 24px;
  text-align: center;
  color: #d8d2c8;
}

.hub-blocked-sub,
.hub-note {
  max-width: 46ch;
  margin: 0 auto;
  font-size: 12px;
  line-height: 1.5;
  color: #8b867d;
}

.hub-studio {
  display: grid;
  place-content: center;
  gap: 14px;
  height: 100%;
  text-align: center;
}

.hub-studio-note {
  margin: 0;
  font-size: 13px;
  color: #b8b2a8;
}

.hub-studio-open {
  justify-self: center;
  padding: 10px 20px;
  border-radius: 10px;
  border: 1px solid rgba(120, 220, 255, 0.4);
  background: rgba(40, 90, 110, 0.35);
  color: #dff6ff;
  font-weight: 700;
  cursor: pointer;
}

.hub-foot {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(12, 11, 9, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11px;
  color: #b8b2a8;
}

.hub-foot input {
  display: block;
  width: 260px;
  margin-top: 4px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: #131210;
  color: #f2ede4;
  font-family: ui-monospace, monospace;
}
</style>
