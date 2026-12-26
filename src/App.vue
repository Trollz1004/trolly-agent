<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';

import StageView from './views/StageView.vue';
import McpView from './views/McpView.vue';
import ProvidersView from './views/ProvidersView.vue';
import ArtistryView from './views/ArtistryView.vue';
import MindView from './views/MindView.vue';
import StudioView from './views/StudioView.vue';
import WorkspaceView from './views/WorkspaceView.vue';
import FloatingPets from './components/FloatingPets.vue';
import { appMode, loadMode } from './lib/mode';
import { HARNESSES, customEndpointOrEmpty, harnessById, type HarnessId } from './lib/harness';

type ViewId = 'stage' | 'workspace' | 'mcp' | 'providers' | 'artistry' | 'studio' | 'mind';

const view = ref<ViewId>('stage');
const harness = ref<HarnessId>(harnessById(localStorage.getItem('trolly-provider') ?? 'local').id);
const providerEndpoint = ref(
  customEndpointOrEmpty(
    localStorage.getItem(`trolly-endpoint-${harness.value}`) ?? harnessById(harness.value).endpoint,
  ),
);

const NAV: { id: ViewId; label: string }[] = [
  { id: 'stage', label: 'Stage' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'mcp', label: 'Tools (MCP)' },
  { id: 'providers', label: 'Providers' },
  { id: 'artistry', label: 'Artistry' },
  { id: 'studio', label: 'Studio' },
  { id: 'mind', label: 'Mind' },
];

const ollamaOnline = ref(false);
const modelCount = ref(0);
const comfyOnline = ref(false);
const hermesOnline = ref(false);
const mcpConnected = ref(0);
const mcpTotal = ref(0);
const dataDir = ref('');

function changeProvider(event: Event) {
  const selected = harnessById((event.target as HTMLSelectElement).value);
  harness.value = selected.id;
  providerEndpoint.value = customEndpointOrEmpty(
    localStorage.getItem(`trolly-endpoint-${selected.id}`) ?? selected.endpoint,
  );
  localStorage.setItem('trolly-provider', selected.id);
}

function saveProviderEndpoint(event: Event) {
  providerEndpoint.value = customEndpointOrEmpty((event.target as HTMLInputElement).value);
  localStorage.setItem(`trolly-endpoint-${harness.value}`, providerEndpoint.value);
}

async function resumeWorkspaceTask(prompt: string) {
  view.value = 'stage';
  await nextTick();
  window.dispatchEvent(new CustomEvent('trolly:resume-task', { detail: prompt }));
}

function toggleGlance() {
  void window.trolly.glance.toggle();
}

async function refreshHealth() {
  try {
    const models = await window.trolly.ollama.models();
    ollamaOnline.value = true;
    modelCount.value = models.length;
  } catch {
    ollamaOnline.value = false;
    modelCount.value = 0;
  }
  try {
    const status = await window.trolly.comfy.status();
    comfyOnline.value = !!status.online;
  } catch {
    comfyOnline.value = false;
  }
  try {
    const status = await window.trolly.hermes.status();
    hermesOnline.value = !!status.online;
  } catch {
    hermesOnline.value = false;
  }
  try {
    const servers = await window.trolly.mcp.list();
    mcpTotal.value = servers.length;
    mcpConnected.value = servers.filter((s: any) => s.status === 'connected').length;
  } catch {
    /* ignore */
  }
}

onMounted(async () => {
  const paths = await window.trolly.paths();
  dataDir.value = paths.dataDir;
  await loadMode();
  await refreshHealth();
  window.trolly.mcp.onChanged(() => refreshHealth());
  setInterval(refreshHealth, 8000);
});
</script>

<template>
  <div class="shell">
    <aside class="rail">
      <div class="rail-brand">
        <div class="rail-mark">T</div>
        <div>
          <div class="rail-title">Trolly Agent</div>
          <div class="rail-sub">desktop companion</div>
        </div>
      </div>

      <nav class="rail-nav">
        <button
          v-for="item in NAV"
          :key="item.id"
          class="rail-item"
          :class="{ active: view === item.id }"
          @click="view = item.id"
        >
          <span class="rail-dot" />
          {{ item.label }}
        </button>
      </nav>

      <div class="rail-foot">
        <div><code>{{ dataDir || 'Local app data' }}</code></div>
        <div>{{ mcpConnected }}/{{ mcpTotal }} tool servers</div>
      </div>
    </aside>

    <main class="main">
      <header class="topbar">
        <h1>{{ NAV.find((n) => n.id === view)?.label }}</h1>
        <div class="spacer" />
        <span class="chip" :class="ollamaOnline ? 'online' : 'offline'">
          <span class="led" />
          Ollama {{ ollamaOnline ? `${modelCount} models` : 'offline' }}
        </span>
        <span class="chip" :class="comfyOnline ? 'online' : 'offline'">
          <span class="led" />
          ComfyUI {{ comfyOnline ? 'ready' : 'offline' }}
        </span>
        <span class="chip" :class="hermesOnline ? 'online' : ''" title="Optional Hermes ethics and QA reviewer">
          <span class="led" />
          Hermes {{ hermesOnline ? 'review' : 'offline' }}
        </span>
        <span class="chip" :class="mcpConnected ? 'online' : ''">
          <span class="led" />
          MCP {{ mcpConnected }}/{{ mcpTotal }}
        </span>

        <button
          class="chip"
          :class="appMode.brainstorming ? 'online' : ''"
          title="Always offer options, push back, and end with a next step"
          @click="appMode.brainstorming = !appMode.brainstorming"
        >
          <span class="led" />
          Brainstorm
        </button>
        <button class="chip" type="button" title="Quick cover. Opens an AI news page. Esc brings this screen back." @click="toggleGlance">
          News
        </button>
        <select class="chip provider-switcher" :value="harness" aria-label="Provider" @change="changeProvider">
          <option v-for="item in HARNESSES" :key="item.id" :value="item.id">{{ item.label }}</option>
        </select>
      </header>

      <section v-if="harness !== 'local'" class="clean-status">
        <strong>Endpoint</strong>
        <input :value="providerEndpoint" :aria-label="`${HARNESSES.find((item) => item.id === harness)?.label} endpoint`" placeholder="http://127.0.0.1:port/v1" @change="saveProviderEndpoint" />
      </section>
      <section class="clean-status">
        <strong>{{ HARNESSES.find((item) => item.id === harness)?.label }}</strong>
        <span>{{ harness === 'local' ? HARNESSES.find((item) => item.id === harness)?.detail : (providerEndpoint || 'Enter a valid local or configured provider endpoint. Credentials stay in the provider service.') }}</span>
      </section>
      <StageView v-show="view === 'stage'" :provider="harness" :provider-endpoint="providerEndpoint" @navigate="view = $event" />
      <WorkspaceView v-show="view === 'workspace'" @resume="resumeWorkspaceTask" />
      <McpView v-show="view === 'mcp'" />
      <ProvidersView v-show="view === 'providers'" />
      <ArtistryView v-show="view === 'artistry'" />
      <StudioView v-show="view === 'studio'" />
      <MindView v-show="view === 'mind'" />
    </main>
    <FloatingPets />
  </div>
</template>
