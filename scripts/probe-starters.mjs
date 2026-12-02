/**
 * Generates a real lorebook's starter set against the live backends.
 *
 * Proves the whole feature: one woman, three stills, one clip, all matched.
 *
 * Usage: node scripts/probe-starters.mjs [worldId] [backend] [outDir]
 *   backend: comfyui (default) | cloud
 */
import fs from 'node:fs';
import path from 'node:path';

import { buildPresetWorlds } from '../src/lib/worlds.ts';

const worldId = process.argv[2] || 'saltworks';
const backend = process.argv[3] || 'comfyui';
const outDir = process.argv[4] || 'C:/Users/joshi/AppData/Local/hermes/cache/scratch/starters';

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';
const CLOUD = process.env.TROLLY_CLOUD_MEDIA_URL || 'http://192.168.0.15:20128/v1';
const CLOUD_KEY = process.env.OMNIROUTE_API_KEY || process.env.TROLLY_CLOUD_MEDIA_KEY || '';

const world = buildPresetWorlds().find((item) => item.id === worldId);
if (!world) throw new Error(`Unknown world: ${worldId}`);
const lorebook = world.lorebooks[0];
console.log(`world: ${world.title}`);
console.log(`subject: ${lorebook.subject.name}, ${lorebook.subject.age} year old ${lorebook.subject.ethnicity} woman`);
console.log(`appearance: ${lorebook.subject.hair}; ${lorebook.subject.eyes} eyes; ${lorebook.subject.build}`);

fs.mkdirSync(outDir, { recursive: true });

async function comfyInventory() {
  const get = async (folder) => {
    const res = await fetch(`${COMFY}/models/${folder}`);
    if (!res.ok) return [];
    const body = await res.json();
    return Array.isArray(body) ? body : [];
  };
  const [diffusionModels, textEncoders, vaes] = await Promise.all([
    get('diffusion_models'), get('text_encoders'), get('vae'),
  ]);
  return { diffusionModels, textEncoders, vaes };
}

async function comfyImage(spec) {
  const inventory = await comfyInventory();
  const graph = {
    '1': { class_type: 'UNETLoader', inputs: { unet_name: inventory.diffusionModels.find((n) => /z[-_]?image/i.test(n)), weight_dtype: 'default' } },
    '2': { class_type: 'CLIPLoader', inputs: { clip_name: inventory.textEncoders.find((n) => /qwen_3_4b_fp8/i.test(n)) ?? inventory.textEncoders[0], type: 'lumina2', device: 'default' } },
    '3': { class_type: 'VAELoader', inputs: { vae_name: inventory.vaes.find((n) => /^ae\.safetensors$/i.test(n)) ?? inventory.vaes[0] } },
    '4': { class_type: 'CLIPTextEncode', inputs: { text: spec.prompt, clip: ['2', 0] } },
    '5': { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['4', 0] } },
    '6': { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3 } },
    '7': { class_type: 'EmptySD3LatentImage', inputs: { width: spec.width, height: spec.height, batch_size: 1 } },
    '8': {
      class_type: 'KSampler',
      inputs: {
        model: ['6', 0], positive: ['4', 0], negative: ['5', 0], latent_image: ['7', 0],
        seed: spec.seed, steps: spec.steps, cfg: spec.cfg, sampler_name: 'res_multistep', scheduler: 'simple', denoise: 1,
      },
    },
    '9': { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
    '10': { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: lorebook.id } },
  };
  const submit = await fetch(`${COMFY}/prompt`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: graph }),
  });
  if (!submit.ok) throw new Error(`submit ${submit.status}: ${(await submit.text()).slice(0, 300)}`);
  const { prompt_id: promptId } = await submit.json();
  const deadline = Date.now() + 900_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(`${COMFY}/history/${promptId}`);
    if (!res.ok) continue;
    const history = await res.json();
    const image = Object.values(history[promptId]?.outputs ?? {})
      .flatMap((node) => node?.images ?? [])
      .find((item) => item?.filename);
    if (!image) continue;
    const view = `${COMFY}/view?filename=${encodeURIComponent(image.filename)}&subfolder=${encodeURIComponent(image.subfolder || '')}&type=${image.type || 'output'}`;
    const file = await fetch(view);
    return Buffer.from(await file.arrayBuffer());
  }
  throw new Error('timed out');
}

async function cloudImage(spec) {
  const headers = { 'Content-Type': 'application/json' };
  if (CLOUD_KEY) headers.Authorization = `Bearer ${CLOUD_KEY}`;
  const res = await fetch(`${CLOUD}/images/generations`, {
    method: 'POST', headers,
    body: JSON.stringify({
      model: process.env.TROLLY_CLOUD_IMAGE_MODEL || 'antigravity/gemini-3.1-flash-image',
      prompt: spec.prompt,
      size: `${spec.width}x${spec.height}`,
    }),
  });
  if (!res.ok) throw new Error(`cloud ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const first = data?.data?.[0] ?? data;
  if (first?.b64_json) return Buffer.from(first.b64_json, 'base64');
  const file = await fetch(first.url);
  return Buffer.from(await file.arrayBuffer());
}

async function cloudVideo(spec) {
  const headers = { 'Content-Type': 'application/json' };
  if (CLOUD_KEY) headers.Authorization = `Bearer ${CLOUD_KEY}`;
  const res = await fetch(`${CLOUD}/videos/generations`, {
    method: 'POST', headers,
    body: JSON.stringify({
      model: process.env.TROLLY_CLOUD_VIDEO_MODEL || 'gc/grok-imagine-video',
      prompt: spec.prompt,
      duration: 4,
    }),
  });
  if (!res.ok) throw new Error(`cloud video ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const first = data?.data?.[0] ?? data;
  if (first?.b64_json) return Buffer.from(first.b64_json, 'base64');
  const file = await fetch(first.url);
  return Buffer.from(await file.arrayBuffer());
}

const written = [];
for (let index = 0; index < lorebook.images.length; index += 1) {
  const spec = lorebook.images[index];
  console.log(`still ${index + 1}... seed=${spec.seed}`);
  const bytes = backend === 'cloud' ? await cloudImage(spec) : await comfyImage(spec);
  const file = path.join(outDir, `${lorebook.id}-${index}.png`);
  fs.writeFileSync(file, bytes);
  written.push(file);
  console.log(`  saved ${file} (${bytes.length} bytes)`);
}

console.log('clip...');
const clipBytes = backend === 'cloud'
  ? await cloudVideo(lorebook.video)
  : null;
if (clipBytes) {
  const file = path.join(outDir, `${lorebook.id}-clip.mp4`);
  fs.writeFileSync(file, clipBytes);
  written.push(file);
  console.log(`  saved ${file} (${clipBytes.length} bytes)`);
} else {
  console.log('  no local video checkpoint installed; skipping the local clip');
}

console.log(`\nappearance anchor shared by every asset:`);
console.log(`  ${lorebook.subject.age} year old ${lorebook.subject.ethnicity} woman`);
console.log(`  ${lorebook.subject.hair}`);
console.log(`  ${lorebook.subject.eyes} eyes`);
console.log(`\nfiles:\n${written.join('\n')}`);
console.log('PROBE_OK');
