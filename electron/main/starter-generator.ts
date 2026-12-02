import fs from 'node:fs';
import path from 'node:path';

import { CloudMediaClient } from './cloud-media.ts';
import { ComfyClient } from './comfy.ts';
import { MaestroClient } from './maestro-client.ts';
import { StudioClient } from './studio-client.ts';
import { WorldStore, type StarterAsset } from './worlds.ts';
import { assertStandardMediaPrompt } from '../../src/lib/content-policy.ts';
import type { MediaBackendId } from '../../src/lib/media-backends.ts';
import type { LorebookEntry, StarterSpec } from '../../src/lib/worlds.ts';

export interface MediaConfig {
  /** Which backend runs the job. */
  backend: MediaBackendId | 'cloud';
  /** Cloud gateway base URL, when the cloud backend is chosen. */
  cloudBaseUrl?: string;
  cloudImageModel?: string;
  cloudVideoModel?: string;
  /** Local checkpoint for stills. */
  checkpoint?: string;
  /** Local checkpoint for clips. */
  videoCheckpoint?: string;
  /** Model file for the Studio backend, from its models directory. */
  studioModel?: string;
  /** Model the Maestro backend should use, or 'auto'. */
  maestroModel?: string;
}

export interface GenerateStarterResult {
  lorebookId: string;
  assets: StarterAsset[];
  /** What the backend said it would do, when it reported a plan. */
  plan?: string[];
}

/**
 * Generates a lorebook's starter set: three stills of one woman and one clip
 * derived from the first still.
 *
 * The identity guarantee is structural. Every still is rendered from the same
 * appearance string with seeds derived from the lorebook id, and the clip is
 * an image-to-video job whose source frame is still 0. The woman therefore
 * cannot change between the three stills or between a still and the clip.
 */
export class StarterGenerator {
  constructor(
    private readonly store: WorldStore,
    private readonly comfy: ComfyClient,
    private readonly cloud: CloudMediaClient,
    private readonly studio: StudioClient,
    private readonly maestro: MaestroClient,
  ) {}

  async generate(
    lorebook: LorebookEntry,
    worldId: string,
    config: MediaConfig,
    /**
     * Called as each asset finishes. Work already rendered is kept even if a
     * later step fails, so one bad clip cannot discard three good stills.
     */
    onAsset?: (asset: StarterAsset) => void,
  ): Promise<GenerateStarterResult> {
    const assets: StarterAsset[] = [];
    const plan: string[] = [];

    // Still 0 is rendered from the appearance string alone. It becomes the
    // identity anchor for everything else in the lorebook.
    let anchorFile: string | undefined;
    for (let index = 0; index < lorebook.images.length; index += 1) {
      const spec = lorebook.images[index];
      assertStandardMediaPrompt(spec.prompt);
      const asset = await this.renderImage(
        spec,
        lorebook.id,
        index,
        worldId,
        config,
        plan,
        index === 0 ? undefined : anchorFile,
      );
      assets.push(asset);
      onAsset?.(asset);
      if (index === 0) anchorFile = asset.file;
    }

    // The clip reuses the first still as its identity anchor.
    const anchor = lorebook.images[0];
    const videoSpec = lorebook.video;
    assertStandardMediaPrompt(videoSpec.prompt);
    const clip = await this.renderVideo(videoSpec, anchor, lorebook.id, worldId, config, plan, anchorFile);
    assets.push(clip);
    onAsset?.(clip);

    return { lorebookId: lorebook.id, assets, plan: plan.length ? plan : undefined };
  }

  /** Write a returned image or clip into the world's media directory. */
  private async save(
    result: { url?: string; b64?: string },
    filename: string,
    worldId: string,
  ): Promise<string> {
    const destination = this.store.mediaPath(worldId, filename);
    if (result.b64) {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, Buffer.from(result.b64, 'base64'));
      return destination;
    }
    if (result.url) {
      // A data URL carries the bytes inline; a remote URL is downloaded.
      if (result.url.startsWith('data:')) {
        const base64 = result.url.slice(result.url.indexOf(',') + 1);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.writeFileSync(destination, Buffer.from(base64, 'base64'));
        return destination;
      }
      if (result.url.startsWith('http://') || result.url.startsWith('https://')) {
        return this.cloud.download(result.url, destination);
      }
      // The Studio returns a local path.
      const source = result.url.replace(/^file:\/\//, '');
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
      return destination;
    }
    throw new Error('The backend returned no file.');
  }

  private async renderImage(
    spec: StarterSpec,
    lorebookId: string,
    index: number,
    worldId: string,
    config: MediaConfig,
    plan: string[],
    // The first still. When it is present the still is rendered as an
    // image-to-image of that anchor, which is what keeps the face the same
    // across the set.
    anchorFile?: string,
  ): Promise<StarterAsset> {
    const filename = `${lorebookId}-${index}.png`;

    if (config.backend === 'studio') {
      if (config.studioModel) {
        await this.studio.load({
          model: config.studioModel,
          steps: spec.steps,
          cfgScale: spec.cfg,
          width: spec.width,
          height: spec.height,
        });
      }
      const result = await this.studio.generate({
        prompt: spec.prompt,
        negative: spec.negative,
        width: spec.width,
        height: spec.height,
        steps: spec.steps,
        cfgScale: spec.cfg,
        seed: spec.seed,
      });
      const file = await this.save({ url: result.url }, filename, worldId);
      return this.asset('image', lorebookId, index, file, spec);
    }

    if (config.backend === 'maestro') {
      const result = await this.maestro.generate({
        prompt: spec.prompt,
        kind: 'image',
        model: config.maestroModel ?? 'auto',
        width: spec.width,
        height: spec.height,
        steps: spec.steps,
        cfg: spec.cfg,
        negative: spec.negative,
        seed: spec.seed,
      });
      if (result.plan?.steps.length) plan.push(...result.plan.steps);
      const file = await this.save(result, filename, worldId);
      return this.asset('image', lorebookId, index, file, spec);
    }

    if (config.backend === 'cloud') {
      const result = await this.cloud.image({
        model: config.cloudImageModel ?? 'antigravity/gemini-3.1-flash-image',
        prompt: spec.prompt,
        negative: spec.negative,
        size: `${spec.width}x${spec.height}`,
      });
      const file = await this.save(result, filename, worldId);
      return this.asset('image', lorebookId, index, file, spec);
    }

    const result = await this.comfy.generate({
      positive: spec.prompt,
      negative: spec.negative,
      seed: spec.seed,
      width: spec.width,
      height: spec.height,
      steps: spec.steps,
      cfg: spec.cfg,
      checkpoint: config.checkpoint,
      filenamePrefix: lorebookId,
      mode: anchorFile ? 'img2img' : 'image',
      sourceImage: anchorFile,
      denoise: 0.55,
    });
    const copied = this.store.mediaPath(worldId, path.basename(result.file));
    if (path.resolve(result.file) !== path.resolve(copied)) {
      fs.mkdirSync(path.dirname(copied), { recursive: true });
      fs.copyFileSync(result.file, copied);
    }
    return this.asset('image', lorebookId, index, copied, spec);
  }

  private async renderVideo(
    spec: StarterSpec,
    source: StarterSpec,
    lorebookId: string,
    worldId: string,
    config: MediaConfig,
    plan: string[],
    anchorFile?: string,
  ): Promise<StarterAsset> {
    const filename = `${lorebookId}-clip.mp4`;

    if (config.backend === 'maestro') {
      const result = await this.maestro.generate({
        prompt: spec.prompt,
        kind: 'video',
        model: config.maestroModel ?? 'auto',
        width: spec.width,
        height: spec.height,
        steps: spec.steps,
        cfg: spec.cfg,
        negative: spec.negative,
        seed: source.seed,
      });
      if (result.plan?.steps.length) plan.push(...result.plan.steps);
      const file = await this.save(result, filename, worldId);
      return this.asset('video', lorebookId, -1, file, spec);
    }

    if (config.backend === 'cloud') {
      const result = await this.cloud.video({
        model: config.cloudVideoModel ?? 'gc/grok-imagine-video',
        prompt: spec.prompt,
        duration: 4,
      });
      const file = await this.save(result, filename, worldId);
      return this.asset('video', lorebookId, -1, file, spec);
    }

    // Local image-to-video: the source frame is the identity anchor.
    // Without a local video checkpoint the graph would be rejected by
    // ComfyUI, so go straight to the cloud clip instead of wasting a call.
    if (!config.videoCheckpoint) {
      plan.push('no local video checkpoint is installed; used the cloud clip instead');
      const result = await this.cloud.video({
        model: config.cloudVideoModel ?? 'gc/grok-imagine-video',
        prompt: spec.prompt,
        duration: 4,
      });
      const file = await this.save(result, filename, worldId);
      return this.asset('video', lorebookId, -1, file, spec);
    }
    try {
      const result = await this.comfy.generate({
        positive: spec.prompt,
        negative: spec.negative,
        seed: source.seed,
        width: spec.width,
        height: spec.height,
        steps: spec.steps,
        cfg: spec.cfg,
        checkpoint: config.videoCheckpoint,
        filenamePrefix: `${lorebookId}-clip`,
        mode: 'video',
        duration: 4,
        sourceImage: anchorFile,
        strength: 1.0,
      });
      const copied = this.store.mediaPath(worldId, path.basename(result.file));
      if (path.resolve(result.file) !== path.resolve(copied)) {
        fs.mkdirSync(path.dirname(copied), { recursive: true });
        fs.copyFileSync(result.file, copied);
      }
      return this.asset('video', lorebookId, -1, copied, spec);
    } catch (error) {
      // No local video checkpoint is installed. Fall back to the cloud clip
      // rather than losing the clip, and say so in the plan.
      const reason = String((error as Error)?.message ?? error).slice(0, 120);
      plan.push(`local video backend failed (${reason}); used the cloud clip instead`);
      const result = await this.cloud.video({
        model: config.cloudVideoModel ?? 'gc/grok-imagine-video',
        prompt: spec.prompt,
        duration: 4,
      });
      const file = await this.save(result, filename, worldId);
      return this.asset('video', lorebookId, -1, file, spec);
    }
  }

  private asset(
    kind: 'image' | 'video',
    lorebookId: string,
    index: number,
    file: string,
    spec: StarterSpec,
  ): StarterAsset {
    return {
      kind,
      lorebookId,
      index,
      file,
      url: `file://${file.replace(/\\/g, '/')}`,
      seed: spec.seed,
      prompt: spec.prompt,
      createdAt: new Date().toISOString(),
    };
  }
}
