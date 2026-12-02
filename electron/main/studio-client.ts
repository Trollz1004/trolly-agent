/**
 * Uncensored Local Studio client.
 *
 * A stable-diffusion.cpp server that exposes an OpenAI-shaped image route and
 * a models directory it watches. Two calls matter:
 *
 *  - POST /api/restart-backend  loads a model (it is the only way to switch
 *    the running checkpoint).
 *  - POST /v1/images/generations  generates with the loaded model.
 *
 * This is a client. The Studio owns its own process, its own models, and its
 * own storage. Trolly only asks it to work.
 */

export interface StudioModel {
  name: string;
  /** Architecture as the Studio classified it: sdxl, sd2, lumina2, ltxv, ... */
  architecture?: string;
}

export interface StudioImageOptions {
  prompt: string;
  negative?: string;
  width?: number;
  height?: number;
  steps?: number;
  cfgScale?: number;
  sampler?: string;
  seed?: number;
}

export interface StudioImageResult {
  /** Local file path or URL the Studio returned. */
  url: string;
  seed?: number;
}

export class StudioClient {
  constructor(private readonly baseUrl = 'http://127.0.0.1:8080') {}

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  /** What the Studio has detected in its models directory. */
  async models(): Promise<StudioModel[]> {
    const res = await fetch(this.url('/api/models'), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const body: any = await res.json();
    const list = Array.isArray(body) ? body : Array.isArray(body?.models) ? body.models : [];
    const out: StudioModel[] = [];
    for (const item of list) {
      if (typeof item === 'string') { out.push({ name: item }); continue; }
      // The Studio reports { filename, sizeBytes, detectedKind }.
      const name = item?.filename ?? item?.name ?? item?.id ?? item?.model ?? item?.file;
      if (name) {
        out.push({
          name: String(name),
          architecture: item?.detectedKind ?? item?.architecture ?? item?.type ?? undefined,
        });
      }
    }
    return out;
  }

  /**
   * Load a model into the backend. The Studio keeps one model loaded at a
   * time, so this is called before a generation that needs a different one.
   */
  async load(options: {
    model: string;
    steps?: number;
    cfgScale?: number;
    sampler?: string;
    width?: number;
    height?: number;
    useGpu?: boolean;
  }): Promise<void> {
    const res = await fetch(this.url('/api/restart-backend'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options.model,
        steps: options.steps ?? 20,
        cfgScale: options.cfgScale ?? 7,
        sampler: options.sampler ?? 'euler',
        width: options.width ?? 832,
        height: options.height ?? 1216,
        use_gpu: options.useGpu ?? true,
        backend_type: 'cuda',
      }),
      signal: AbortSignal.timeout(300_000),
    });
    if (!res.ok) {
      throw new Error(`Studio could not load ${options.model}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
  }

  /** Generate one image with the currently loaded model. */
  async generate(options: StudioImageOptions): Promise<StudioImageResult> {
    const body: Record<string, unknown> = {
      prompt: options.prompt,
      n: 1,
      size: `${options.width ?? 832}x${options.height ?? 1216}`,
      steps: options.steps ?? 20,
      cfg_scale: options.cfgScale ?? 7,
    };
    if (options.negative) body.negative_prompt = options.negative;
    if (options.sampler) body.sampler = options.sampler;
    if (options.seed !== undefined) body.seed = options.seed;

    const res = await fetch(this.url('/v1/images/generations'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(600_000),
    });
    if (!res.ok) {
      throw new Error(`Studio generation failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    const data: any = await res.json();
    const first = Array.isArray(data?.data) ? data.data[0] : data;
    const url = first?.url ?? first?.b64_json;
    if (!url) throw new Error('Studio returned no image.');
    return { url: String(url), seed: first?.seed };
  }

  /** Files the Studio has produced. */
  async outputs(): Promise<{ filename: string; url: string }[]> {
    const res = await fetch(this.url('/api/outputs'), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const body: any = await res.json();
    const list = Array.isArray(body) ? body : Array.isArray(body?.outputs) ? body.outputs : [];
    const out: { filename: string; url: string }[] = [];
    for (const item of list) {
      const filename = typeof item === 'string' ? item : item?.filename ?? item?.name;
      const url = typeof item === 'object' ? item?.url : undefined;
      if (filename) out.push({ filename: String(filename), url: String(url ?? filename) });
    }
    return out;
  }
}
