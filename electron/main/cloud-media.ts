import fs from 'node:fs';
import path from 'node:path';

/**
 * Cloud media client.
 *
 * Image and video generation through an OpenAI-compatible gateway that
 * exposes /v1/images/generations and /v1/videos/generations. Credentials
 * belong to the gateway, never to Trolly: this client takes a base URL and
 * an optional bearer token supplied by the provider service.
 *
 * Used as the cloud half of the media pipeline. The local ComfyUI backend
 * stays the default for work that must not leave the machine.
 */

export interface CloudImageResult {
  /** Base64 payload when the gateway returns one. */
  b64?: string;
  /** Remote URL when the gateway returns one. */
  url?: string;
  mime: string;
}

export interface CloudVideoResult {
  url?: string;
  b64?: string;
  mime: string;
}

export interface CloudMediaOptions {
  baseUrl: string;
  /** Optional bearer token for the gateway. */
  apiKey?: string;
  /** Abort after this many milliseconds. */
  timeoutMs?: number;
}

function trimSlash(value: string): string {
  return String(value ?? '').replace(/\/+$/, '');
}

export class CloudMediaClient {
  constructor(private readonly options: CloudMediaOptions) {}

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const key = String(this.options.apiKey ?? '').trim();
    if (key) headers.Authorization = `Bearer ${key}`;
    return headers;
  }

  /**
   * Generate one image. The gateway decides the output shape: either a
   * base64 payload or a URL.
   */
  async image(input: { model: string; prompt: string; size?: string; negative?: string }): Promise<CloudImageResult> {
    const response = await fetch(`${trimSlash(this.options.baseUrl)}/images/generations`, {
      method: 'POST',
      headers: this.headers(),
      signal: AbortSignal.timeout(this.options.timeoutMs ?? 300_000),
      body: JSON.stringify({
        model: input.model,
        prompt: input.prompt,
        ...(input.size ? { size: input.size } : {}),
        ...(input.negative ? { negative_prompt: input.negative } : {}),
      }),
    });
    if (!response.ok) {
      throw new Error(`Cloud image generation failed: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    }
    const data: any = await response.json();
    const first = Array.isArray(data?.data) ? data.data[0] : data;
    const b64 = typeof first?.b64_json === 'string' ? first.b64_json : undefined;
    const url = typeof first?.url === 'string' ? first.url : undefined;
    if (!b64 && !url) throw new Error('Cloud image generation returned no image.');
    return { b64, url, mime: 'image/png' };
  }

  /** Generate one video clip. */
  async video(input: { model: string; prompt: string; image?: string; duration?: number }): Promise<CloudVideoResult> {
    const response = await fetch(`${trimSlash(this.options.baseUrl)}/videos/generations`, {
      method: 'POST',
      headers: this.headers(),
      signal: AbortSignal.timeout(this.options.timeoutMs ?? 900_000),
      body: JSON.stringify({
        model: input.model,
        prompt: input.prompt,
        ...(input.image ? { image: input.image } : {}),
        ...(input.duration ? { duration: input.duration } : {}),
      }),
    });
    if (!response.ok) {
      throw new Error(`Cloud video generation failed: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    }
    const data: any = await response.json();
    const first = Array.isArray(data?.data) ? data.data[0] : data;
    const url = typeof first?.url === 'string' ? first.url : undefined;
    const b64 = typeof first?.b64_json === 'string' ? first.b64_json : undefined;
    if (!url && !b64) throw new Error('Cloud video generation returned no clip.');
    return { url, b64, mime: 'video/mp4' };
  }

  /** Download a remote asset into a local file. */
  async download(url: string, destination: string): Promise<string> {
    const response = await fetch(url, { signal: AbortSignal.timeout(600_000) });
    if (!response.ok) throw new Error(`Asset download failed: HTTP ${response.status}`);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, Buffer.from(await response.arrayBuffer()));
    return destination;
  }
}
