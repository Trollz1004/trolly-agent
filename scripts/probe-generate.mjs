/**
 * Real generation probe against the running ComfyUI.
 *
 * Submits the same Z-Image graph the app builds, polls for the result, and
 * saves the file. Run it to prove the local pipeline end to end.
 *
 * Usage: node scripts/probe-generate.mjs "prompt" [outfile] [backend]
 *   backend: comfyui (default) | cloud
 */
import fs from 'node:fs';
import path from 'node:path';

const prompt = process.argv[2] || 'a red apple on a wooden table, studio light';
const outFile = process.argv[3] || 'probe-output.png';
const backend = process.argv[4] || 'comfyui';

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';
const CLOUD = process.env.TROLLY_CLOUD_MEDIA_URL || 'http://192.168.0.15:20128/v1';
const CLOUD_KEY = process.env.OMNIROUTE_API_KEY || process.env.TROLLY_CLOUD_MEDIA_KEY || '';

async function comfyInventory() {
  const get = async (folder) => {
    const res = await fetch(`${COMFY}/models/${folder}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  };
  const [diffusionModels, textEncoders, vaes] = await Promise.all([
    get('diffusion_models'), get('text_encoders'), get('vae'),
  ]);
  return { diffusionModels, textEncoders, vaes };
}

async function runComfy() {
  const inventory = await comfyInventory();
  const unetName = inventory.diffusionModels.find((n) => /z[-_]?image/i.test(n));
  const textEncoder = inventory.textEncoders.find((n) => /qwen_3_4b/i.test(n)) || inventory.textEncoders[0];
  const vaeName = inventory.vaes.find((n) => /^ae\.safetensors$/i.test(n)) || inventory.vaes[0];
  console.log('unet:', unetName, '| clip:', textEncoder, '| vae:', vaeName);
  if (!unetName) throw new Error('No Z-Image diffusion model installed.');

  const graph = {
    '1': { class_type: 'UNETLoader', inputs: { unet_name: unetName, weight_dtype: 'default' } },
    '2': { class_type: 'CLIPLoader', inputs: { clip_name: textEncoder, type: 'lumina2', device: 'default' } },
    '3': { class_type: 'VAELoader', inputs: { vae_name: vaeName } },
    '4': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['2', 0] } },
    '5': { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['4', 0] } },
    '6': { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3 } },
    '7': { class_type: 'EmptySD3LatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
    '8': {
      class_type: 'KSampler',
      inputs: {
        model: ['6', 0], positive: ['4', 0], negative: ['5', 0], latent_image: ['7', 0],
        seed: 424242, steps: 8, cfg: 1, sampler_name: 'res_multistep', scheduler: 'simple', denoise: 1,
      },
    },
    '9': { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
    '10': { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: 'probe' } },
  };

  const submit = await fetch(`${COMFY}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: graph }),
  });
  if (!submit.ok) throw new Error(`submit failed ${submit.status}: ${(await submit.text()).slice(0, 400)}`);
  const { prompt_id: promptId } = await submit.json();
  console.log('submitted', promptId);

  const deadline = Date.now() + 600_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(`${COMFY}/history/${promptId}`);
    if (!res.ok) continue;
    const history = await res.json();
    const entry = history[promptId];
    // SaveImage is node '10'; walk every node so the probe does not depend
    // on one graph layout.
    const image = Object.values(entry?.outputs ?? {})
      .flatMap((node) => node?.images ?? [])
      .find((item) => item?.filename);
    if (!image) continue;
    const view = `${COMFY}/view?filename=${encodeURIComponent(image.filename)}&subfolder=${encodeURIComponent(image.subfolder || '')}&type=${image.type || 'output'}`;
    const file = await fetch(view);
    const bytes = Buffer.from(await file.arrayBuffer());
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, bytes);
    console.log(`SAVED ${outFile} (${bytes.length} bytes) seed=${image.filename}`);
    return true;
  }
  throw new Error('timed out waiting for the render');
}

async function runCloud() {
  const headers = { 'Content-Type': 'application/json' };
  if (CLOUD_KEY) headers.Authorization = `Bearer ${CLOUD_KEY}`;
  const res = await fetch(`${CLOUD}/images/generations`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: process.env.TROLLY_CLOUD_IMAGE_MODEL || 'antigravity/gemini-3.1-flash-image',
      prompt,
      size: '1024x1024',
    }),
  });
  if (!res.ok) throw new Error(`cloud failed ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const first = data?.data?.[0] ?? data;
  if (first?.b64_json) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, Buffer.from(first.b64_json, 'base64'));
    console.log(`SAVED ${outFile} (base64)`);
    return true;
  }
  if (first?.url) {
    const file = await fetch(first.url);
    const bytes = Buffer.from(await file.arrayBuffer());
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, bytes);
    console.log(`SAVED ${outFile} (${bytes.length} bytes) from ${first.url}`);
    return true;
  }
  throw new Error('cloud returned no image');
}

const ok = backend === 'cloud' ? await runCloud() : await runComfy();
console.log(ok ? 'PROBE_OK' : 'PROBE_FAILED');
process.exit(ok ? 0 : 1);
