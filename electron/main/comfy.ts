/**
 * ComfyUI client — the "Artistry" backend for Trolly Agent.
 *
 * Speaks the ComfyUI HTTP API: /system_stats for health, /prompt to submit a
 * graph, /history to poll, /view to read the rendered image.
 */
import fs from 'node:fs';
import path from 'node:path';

import {
  buildImg2ImgWorkflow,
  buildLtxImgToVideoWorkflow,
  buildLtxVideoWorkflow,
  buildLtxvVideoWorkflow,
  buildTxt2ImgWorkflow,
  buildZImageImg2ImgWorkflow,
  buildZImageWorkflow,
  comfyViewUrl,
  isLtx09Checkpoint,
  parseComfyHistoryImage,
  requireImageCheckpoint,
  requireVideoCheckpoint,
} from '../../src/lib/comfyui.ts';

export interface GenerateOptions {
  positive: string;
  negative?: string;
  seed?: number;
  width?: number;
  height?: number;
  steps?: number;
  cfg?: number;
  checkpoint?: string;
  filenamePrefix?: string;
  mode?: 'image' | 'video' | 'img2img';
  /** Video duration in seconds (video mode). */
  duration?: number;
  frameRate?: number;
  generateAudio?: boolean;
  /** Absolute path of the anchor still that conditions this render. */
  sourceImage?: string;
  /** How much of the anchor to keep (img2img mode). */
  denoise?: number;
  /** Text encoder for a standalone video model. */
  textEncoder?: string;
  /** How strongly the anchor still conditions the clip (video mode). */
  strength?: number;
}

export class ComfyClient {
  constructor(private baseUrl: string, private dataDir: string) {}

  private url(p: string) {
    return `${this.baseUrl.replace(/\/+$/, '')}${p}`;
  }

  /** The LTX video checkpoint the machine has, if any. */
  async listVideoCheckpoints(): Promise<string[]> {
    const inventory = await this.inventory();
    return inventory.checkpoints.filter((name) => /ltx/i.test(name));
  }

  /** Read the checkpoint names the running ComfyUI actually has. */
  async listCheckpoints(): Promise<string[]> {
    try {
      const res = await fetch(this.url('/object_info/CheckpointLoaderSimple'), {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return [];
      const data: any = await res.json();
      return data?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] ?? [];
    } catch {
      return [];
    }
  }

  /**
   * Every model the running ComfyUI actually has, grouped by kind. The app
   * must offer what is installed, not a hardcoded list.
   */
  async inventory(): Promise<{ checkpoints: string[]; diffusionModels: string[]; textEncoders: string[]; vaes: string[] }> {
    const get = async (folder: string): Promise<string[]> => {
      try {
        const res = await fetch(this.url(`/models/${folder}`));
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data.map(String) : [];
      } catch {
        return [];
      }
    };
    const [checkpoints, diffusionModels, textEncoders, vaes] = await Promise.all([
      get('checkpoints'),
      get('diffusion_models'),
      get('text_encoders'),
      get('vae'),
    ]);
    return { checkpoints, diffusionModels, textEncoders, vaes };
  }

  /** Files the backend has already written, newest first. */
  /**
   * Send a local file to ComfyUI's input folder and return the name the
   * LoadImage node will know it by. This is how a still becomes the
   * identity anchor for the next still and for the clip.
   */
  async uploadInput(filePath: string): Promise<string> {
    const bytes = fs.readFileSync(filePath);
    const form = new FormData();
    form.append('image', new Blob([bytes]), path.basename(filePath));
    form.append('overwrite', 'true');
    form.append('type', 'input');
    const res = await fetch(this.url('/upload/image'), { method: 'POST', body: form });
    if (!res.ok) {
      throw new Error(`ComfyUI /upload/image failed: ${res.status}`);
    }
    const body = (await res.json()) as { name?: string; subfolder?: string };
    if (!body.name) throw new Error('ComfyUI upload returned no file name');
    return body.subfolder ? `${body.subfolder}/${body.name}` : body.name;
  }

  async outputs(limit = 40): Promise<{ filename: string; url: string }[]> {
    try {
      const res = await fetch(this.url('/history?max_items=' + limit));
      if (!res.ok) return [];
      const data = await res.json();
      const out: { filename: string; url: string }[] = [];
      for (const entry of Object.values(data as Record<string, any>)) {
        for (const outputs of Object.values(entry?.outputs ?? {})) {
          const anyOut = outputs as any;
          for (const img of anyOut.images ?? []) {
            out.push({ filename: img.filename, url: this.url(`/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder ?? '')}&type=${img.type ?? 'output'}`) });
          }
          for (const vid of anyOut.videos ?? []) {
            out.push({ filename: vid.filename, url: this.url(`/view?filename=${encodeURIComponent(vid.filename)}&subfolder=${encodeURIComponent(vid.subfolder ?? '')}&type=${vid.type ?? 'output'}`) });
          }
        }
      }
      return out.slice(0, limit);
    } catch {
      return [];
    }
  }

  async status() {
    try {
      const res = await fetch(this.url('/system_stats'), { signal: AbortSignal.timeout(6000) });
      if (!res.ok) return { online: false, error: `HTTP ${res.status}` };
      const data = await res.json();
      const device = data?.devices?.[0];
      return {
        online: true,
        comfyuiVersion: data?.system?.comfyui_version,
        device: device?.name,
        vramTotal: device?.vram_total,
        vramFree: device?.vram_free,
      };
    } catch (err: any) {
      return { online: false, error: String(err?.message ?? err) };
    }
  }

  /** Submit a txt2img graph and return the rendered image as a local file. */
  async generate(options: GenerateOptions) {
    const opts = { ...options };
    // What the caller named, as opposed to what we pick for them. The two
    // must not be confused: a model the user named always wins, but a model
    // we auto-detect does not get to override the preferred default.
    const explicitCheckpoint = opts.checkpoint;
    const inventory = await this.inventory();

    // A standalone Z-Image build lives in diffusion_models/, not in
    // checkpoints/, and it brings its own VAE and text encoder.
    const zImageBuild =
      inventory.diffusionModels.find((name) => /z[-_]?image/i.test(name)) ??
      (explicitCheckpoint && /z[-_]?image/i.test(explicitCheckpoint)
        ? explicitCheckpoint
        : undefined);

    let zImageOptions = opts as any;
    if (zImageBuild) {
      zImageOptions = {
        ...opts,
        unetName: zImageBuild,
        textEncoder: inventory.textEncoders.find((name) => /qwen_3_4b/i.test(name))
          ?? inventory.textEncoders[0],
        vaeName: inventory.vaes.find((name: string) => /^ae\.safetensors$/i.test(name))
          ?? inventory.vaes[0],
      };
      // The caller carries sampler settings for an SDXL checkpoint, where 30
      // steps at cfg 7 is right. Z-Image Turbo is distilled and wants its own
      // sampler settings, so the inherited ones are dropped and the model's
      // defaults apply.
      delete zImageOptions.steps;
      delete zImageOptions.cfg;
      delete zImageOptions.sampler;
      delete zImageOptions.scheduler;
    }

    // Which chain this render uses:
    //  - a Z-Image build has its own loader, sampler and VAE;
    //  - a full checkpoint (SDXL, so Pony and Illustrious) uses the classic
    //    checkpoint -> KSampler chain.
    // The anchor and the stills derived from it must agree, so the choice is
    // made the same way for both.
    let useZImage = false;
    if (opts.mode !== 'video') {
      if (explicitCheckpoint) {
        // The user named a model. That model wins, even when a Z-Image build
        // is also installed.
        useZImage = /z[-_]?image/i.test(explicitCheckpoint);
        if (!useZImage) {
          opts.checkpoint = requireImageCheckpoint(explicitCheckpoint);
        }
      } else {
        // Nothing was named. Prefer a standalone Z-Image build, because it
        // is the default the app ships with, and fall back to the first full
        // checkpoint when there is no Z-Image build installed.
        useZImage = Boolean(zImageBuild);
        if (!useZImage) {
          opts.checkpoint = requireImageCheckpoint(inventory.checkpoints[0]);
        }
      }
    }

    let videoOptions = opts as any;
    if (opts.mode === 'video') {
      // Pick the video checkpoint and the chain that matches it.
      const installed = inventory.checkpoints.find((name) => /ltx/i.test(name));
      const checkpoint = requireVideoCheckpoint(opts.checkpoint ?? installed);
      const is09 = isLtx09Checkpoint(checkpoint);
      videoOptions = {
        ...opts,
        checkpoint,
        ...(is09
          ? {
              textEncoder: inventory.textEncoders.find((name) => /t5xxl/i.test(name))
                ?? (opts as any).textEncoder,
              sampler: 'euler',
              scheduler: 'simple',
            }
          : {}),
      };
    }

    // An anchor still can condition the next still and the clip. It has to
    // live in ComfyUI's input folder before LoadImage can read it.
    let anchorInput: string | undefined;
    const sourceImage = (opts as any).sourceImage as string | undefined;
    if (sourceImage) {
      anchorInput = await this.uploadInput(sourceImage);
    }

    const isImg2Img = (opts as any).mode === 'img2img';
    const graph =
      opts.mode === 'video'
        ? (isLtx09Checkpoint(videoOptions.checkpoint)
            ? (anchorInput
                ? buildLtxImgToVideoWorkflow({ ...videoOptions, sourceImage: anchorInput })
                : buildLtxVideoWorkflow(videoOptions))
            : buildLtxvVideoWorkflow(videoOptions))
        : useZImage
          ? (isImg2Img
              ? buildZImageImg2ImgWorkflow({ ...zImageOptions, sourceImage: anchorInput })
              : buildZImageWorkflow(zImageOptions))
          : (isImg2Img
              ? buildImg2ImgWorkflow({ ...(opts as any), sourceImage: anchorInput })
              : buildTxt2ImgWorkflow(opts as any));

    const submit = await fetch(this.url('/prompt'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(graph),
    });
    if (!submit.ok) {
      throw new Error(`ComfyUI /prompt failed: ${submit.status} ${(await submit.text()).slice(0, 300)}`);
    }
    const { prompt_id: promptId } = await submit.json();
    if (!promptId) throw new Error('ComfyUI did not return a prompt_id');

    const deadline = Date.now() + 300_000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(this.url(`/history/${promptId}`));
      if (!res.ok) continue;
      const history = await res.json();
      const image = parseComfyHistoryImage(history, promptId);
      if (!image) continue;

      const viewUrl = comfyViewUrl(this.baseUrl, image);
      const fileRes = await fetch(viewUrl);
      if (!fileRes.ok) throw new Error(`ComfyUI /view failed: ${fileRes.status}`);

      const outDir = path.join(this.dataDir, 'artistry');
      fs.mkdirSync(outDir, { recursive: true });
      const file = path.join(outDir, image.filename);
      fs.writeFileSync(file, Buffer.from(await fileRes.arrayBuffer()));
      return { promptId, file, url: viewUrl, kind: image.kind ?? 'image' };
    }
    throw new Error('ComfyUI generation timed out');
  }
}
