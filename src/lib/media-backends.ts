/**
 * Media backends.
 *
 * Three backends, all clients. Trolly never owns the server.
 *
 *  - `comfyui`  — local ComfyUI graph execution. The default for local work.
 *  - `studio`   — Uncensored Local Studio: a stable-diffusion.cpp server that
 *                 exposes an OpenAI-shaped /v1/images/generations route and
 *                 watches a models directory. Good for Pony and other
 *                 single-file checkpoints.
 *  - `maestro`  — Maestro: a director-style media service. It plans and routes
 *                 multi-step media jobs instead of running one graph, so the
 *                 app hands it the whole job and reports what it decided.
 *
 * The Studio route prefers the Studio's own image API on its own port. The
 * Maestro route talks to its HTTP surface and falls back to its MCP surface
 * when only that is exposed.
 */

export type MediaBackendId = 'comfyui' | 'studio' | 'maestro';

export interface BackendEndpoint {
  id: MediaBackendId;
  label: string;
  detail: string;
  /** Base URL of the service. */
  baseUrl: string;
  /** Whether the service exposes an OpenAI-shaped image route. */
  openAiImages: boolean;
  /** Whether the service exposes a Director-style job route. */
  director: boolean;
}

/** The known backends and their default addresses. */
export const MEDIA_BACKENDS: BackendEndpoint[] = [
  {
    id: 'comfyui',
    label: 'ComfyUI (local)',
    detail: 'Runs a graph on this machine through the ComfyUI HTTP API.',
    baseUrl: 'http://127.0.0.1:8188',
    openAiImages: false,
    director: false,
  },
  {
    id: 'studio',
    label: 'Uncensored Local Studio',
    detail: 'stable-diffusion.cpp server. OpenAI-shaped image route and a live models directory.',
    baseUrl: 'http://127.0.0.1:8080',
    openAiImages: true,
    director: false,
  },
  {
    id: 'maestro',
    label: 'Maestro director',
    detail: 'Plans and routes multi-step media jobs instead of running a single graph.',
    baseUrl: 'http://127.0.0.1:7860',
    openAiImages: true,
    director: true,
  },
];

export function mediaBackendById(id: string): BackendEndpoint {
  return MEDIA_BACKENDS.find((item) => item.id === id) ?? MEDIA_BACKENDS[0];
}

export interface BackendHealth {
  id: MediaBackendId;
  online: boolean;
  /** What the service reported about itself. */
  detail: string;
  /** Models the service has available, when it reports them. */
  models: string[];
  error?: string;
}

/**
 * Ask a backend what it has. Each service exposes a different probe, so the
 * probe is per-backend and a failure never takes the others down.
 */
export async function probeBackend(
  endpoint: BackendEndpoint,
  // The Studio answers fast when idle but can hold the request while it is
  // rendering, so give the probes more room than a UI refresh wants.
  timeoutMs = 10_000,
): Promise<BackendHealth> {
  const fetchWithTimeout = (url: string, init?: RequestInit) =>
    fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

  try {
    if (endpoint.id === 'comfyui') {
      const res = await fetchWithTimeout(`${endpoint.baseUrl}/system_stats`);
      if (!res.ok) return { id: endpoint.id, online: false, detail: `HTTP ${res.status}`, models: [] };
      const data: any = await res.json();
      const device = data?.devices?.[0];
      const models: string[] = [];
      for (const folder of ['checkpoints', 'diffusion_models']) {
        try {
          const list = await fetchWithTimeout(`${endpoint.baseUrl}/models/${folder}`);
          if (list.ok) {
            const body = await list.json();
            if (Array.isArray(body)) models.push(...body.map(String));
          }
        } catch { /* one folder failing is not fatal */ }
      }
      return {
        id: endpoint.id,
        online: true,
        detail: `${device?.name ?? 'ComfyUI'} · ${models.length} models`,
        models,
      };
    }

    if (endpoint.id === 'studio') {
      // The Studio exposes health and model listing on its own API port.
      const health = await fetchWithTimeout(`${endpoint.baseUrl}/api/health`).catch(() => null);
      const modelsRes = await fetchWithTimeout(`${endpoint.baseUrl}/api/models`).catch(() => null);
      const models: string[] = [];
      if (modelsRes?.ok) {
        const body: any = await modelsRes.json();
        const list = Array.isArray(body) ? body : Array.isArray(body?.models) ? body.models : [];
        for (const item of list) {
          const name = typeof item === 'string'
            ? item
            : item?.filename ?? item?.name ?? item?.id ?? item?.model;
          if (name) models.push(String(name));
        }
      }
      const online = Boolean(health?.ok) || Boolean(modelsRes?.ok);
      return {
        id: endpoint.id,
        online,
        detail: online ? `Uncensored Local Studio · ${models.length} models` : 'Studio API not reachable',
        models,
        error: online ? undefined : 'Studio API not reachable',
      };
    }

    // Maestro: its HTTP surface answers on the same port as its MCP server.
    const res = await fetchWithTimeout(`${endpoint.baseUrl}/api/health`).catch(() => null);
    if (!res) {
      const models = await fetchWithTimeout(`${endpoint.baseUrl}/v1/models`).catch(() => null);
      const online = Boolean(models?.ok);
      return {
        id: endpoint.id,
        online,
        detail: online ? 'Maestro reachable' : 'Maestro not reachable',
        models: [],
        error: online ? undefined : 'Maestro not reachable',
      };
    }
    const body: any = await res.json().catch(() => ({}));
    const models: string[] = Array.isArray(body?.models) ? body.models.map(String) : [];
    return {
      id: endpoint.id,
      online: true,
      detail: `Maestro director · ${models.length} models`,
      models,
    };
  } catch (err: any) {
    return {
      id: endpoint.id,
      online: false,
      detail: String(err?.message ?? err),
      models: [],
      error: String(err?.message ?? err),
    };
  }
}

/**
 * Probe every backend at once. One dead service never hides the others.
 */
export async function probeAllBackends(
  endpoints: MediaBackendId[] = ['comfyui', 'studio', 'maestro'],
): Promise<BackendHealth[]> {
  const targets = endpoints.map((id) => mediaBackendById(id));
  return Promise.all(targets.map((endpoint) => probeBackend(endpoint)));
}

/** The first backend that is online, preferring the caller's order. */
export function pickOnlineBackend(health: BackendHealth[]): BackendHealth | undefined {
  return health.find((item) => item.online);
}
