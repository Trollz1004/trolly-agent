/**
 * Probe the Z-Image image-to-image chain: render an anchor with Z-Image,
 * then derive a second still from it with the same model and the same VAE.
 *
 * Usage: node scripts/probe-zimage-i2i.mjs
 */
import fs from 'node:fs';

import {
  buildZImageImg2ImgWorkflow,
  buildZImageWorkflow,
} from '../src/lib/comfyui.ts';

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';
const SCRATCH = 'C:/Users/joshi/AppData/Local/hermes/cache/scratch';

const APPEARANCE =
  'a 28 year old Sri Lankan woman, silver-grey locs, stormy blue eyes, athletic build, wearing a charcoal turtleneck and tailored trousers';

const Z = {
  unetName: 'z_image_turbo_int8_convrot.safetensors',
  textEncoder: 'qwen_3_4b_fp8_mixed.safetensors',
  vaeName: 'ae.safetensors',
  width: 832,
  height: 1216,
  steps: 8,
  cfg: 1.0,
};

async function run(label, graph) {
  const submit = await fetch(`${COMFY}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(graph),
  });
  if (!submit.ok) {
    throw new Error(`${label} submit failed ${submit.status}: ${(await submit.text()).slice(0, 800)}`);
  }
  const { prompt_id: promptId } = await submit.json();
  console.log(`${label} submitted ${promptId}`);
  const deadline = Date.now() + 900_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    const res = await fetch(`${COMFY}/history/${promptId}`);
    if (!res.ok) continue;
    const history = await res.json();
    const entry = history[promptId];
    if (entry?.status?.status_str === 'error') {
      throw new Error(`${label} render error: ${JSON.stringify(entry.status.messages).slice(0, 800)}`);
    }
    const files = [];
    for (const node of Object.values(entry?.outputs ?? {})) {
      for (const image of node?.images ?? []) files.push(image);
    }
    if (!files.length) continue;
    const file = files[0];
    const view = `${COMFY}/view?filename=${encodeURIComponent(file.filename)}&subfolder=${encodeURIComponent(file.subfolder || '')}&type=${file.type || 'output'}`;
    return Buffer.from(await (await fetch(view)).arrayBuffer());
  }
  throw new Error(`${label} timed out`);
}

async function uploadInput(file, name) {
  const form = new FormData();
  form.append('image', new Blob([fs.readFileSync(file)]), name);
  form.append('overwrite', 'true');
  form.append('type', 'input');
  const res = await fetch(`${COMFY}/upload/image`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload failed ${res.status}`);
  const body = await res.json();
  console.log('uploaded as:', body.name);
  return body.subfolder ? `${body.subfolder}/${body.name}` : body.name;
}

const anchorBytes = await run(
  'Z-IMAGE ANCHOR',
  buildZImageWorkflow({
    ...Z,
    positive: `${APPEARANCE}, waist-up portrait, looking at the viewer, calm expression, a cluttered workshop bench behind her, dust in the air, cinematic photography, soft overcast light, muted teal and rust palette, single subject, consistent character, high detail, sharp focus`,
    seed: 1409678739,
    filenamePrefix: 'probe-zimage-anchor',
  }),
);
fs.writeFileSync(`${SCRATCH}/probe-zimage-anchor.png`, anchorBytes);
console.log(`ANCHOR saved (${anchorBytes.length} bytes)`);

const uploaded = await uploadInput(`${SCRATCH}/probe-zimage-anchor.png`, 'probe-zimage-anchor.png');

const derivedBytes = await run(
  'Z-IMAGE IMG2IMG',
  buildZImageImg2ImgWorkflow({
    ...Z,
    positive: `${APPEARANCE}, three-quarter view, mid-stride, glancing over her shoulder, a rain-slick alley with neon signage out of focus, cinematic photography, soft overcast light, muted teal and rust palette, single subject, consistent character, high detail, sharp focus`,
    sourceImage: uploaded,
    seed: 1409686658,
    denoise: 0.55,
    filenamePrefix: 'probe-zimage-i2i',
  }),
);
fs.writeFileSync(`${SCRATCH}/probe-zimage-i2i.png`, derivedBytes);
console.log(`DERIVED saved (${derivedBytes.length} bytes)`);
console.log('PROBE_OK');
