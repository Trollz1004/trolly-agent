/**
 * Probe the identity chain: an anchor still conditions the next still
 * (image-to-image) and the clip (LTXV image-to-video).
 *
 * Usage: node scripts/probe-identity-chain.mjs <anchor.png>
 */
import fs from 'node:fs';
import path from 'node:path';

import { buildImg2ImgWorkflow, buildLtxImgToVideoWorkflow } from '../src/lib/comfyui.ts';

const anchor = process.argv[2];
if (!anchor) throw new Error('usage: node scripts/probe-identity-chain.mjs <anchor.png>');
if (!fs.existsSync(anchor)) throw new Error(`anchor not found: ${anchor}`);

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';
const SCRATCH = 'C:/Users/joshi/AppData/Local/hermes/cache/scratch';

const APPEARANCE =
  'a 28 year old Sri Lankan woman, silver-grey locs, stormy blue eyes, athletic build, wearing a black turtleneck and grey trousers';

async function uploadInput(file) {
  const form = new FormData();
  form.append('image', new Blob([fs.readFileSync(file)]), path.basename(file));
  form.append('overwrite', 'true');
  form.append('type', 'input');
  const res = await fetch(`${COMFY}/upload/image`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`upload failed ${res.status}`);
  const body = await res.json();
  console.log('uploaded as:', body.name, '| subfolder:', body.subfolder ?? '(none)');
  return body.subfolder ? `${body.subfolder}/${body.name}` : body.name;
}

async function run(label, graph, outFile) {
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
      for (const video of node?.videos ?? []) files.push(video);
    }
    if (!files.length) continue;
    const file = files[0];
    const view = `${COMFY}/view?filename=${encodeURIComponent(file.filename)}&subfolder=${encodeURIComponent(file.subfolder || '')}&type=${file.type || 'output'}`;
    const bytes = Buffer.from(await (await fetch(view)).arrayBuffer());
    fs.writeFileSync(outFile, bytes);
    console.log(`${label} SAVED ${outFile} (${bytes.length} bytes)`);
    return outFile;
  }
  throw new Error(`${label} timed out`);
}

const uploaded = await uploadInput(anchor);

await run(
  'IMG2IMG',
  buildImg2ImgWorkflow({
    positive: `${APPEARANCE}, three-quarter view, mid-stride, glancing over her shoulder, a rain-slick alley with neon signage out of focus, cinematic photography, soft overcast light, muted teal and rust palette, single subject, consistent character, high detail, sharp focus`,
    sourceImage: uploaded,
    seed: 1409686658,
    width: 832,
    height: 1216,
    steps: 30,
    cfg: 7,
    denoise: 0.55,
    checkpoint: 'ponyDiffusionV6XL_v6StartWithThisOne.safetensors',
    filenamePrefix: 'probe-anchor-img2img',
  }),
  `${SCRATCH}/probe-anchor-img2img.png`,
);

await run(
  'LTX-IMG2VIDEO',
  buildLtxImgToVideoWorkflow({
    positive: `${APPEARANCE}, slow gentle motion, subtle breathing and blinking, camera holds steady, cinematic photography, soft overcast light, muted teal and rust palette, consistent character, smooth motion, high detail`,
    sourceImage: uploaded,
    seed: 1409678739,
    width: 832,
    height: 1216,
    length: 25,
    frameRate: 25,
    steps: 8,
    cfg: 3.0,
    strength: 1.0,
    checkpoint: 'ltxv-2b-0.9.8-distilled-fp8.safetensors',
    textEncoder: 't5xxl_fp8_e4m3fn_scaled.safetensors',
    filenamePrefix: 'probe-anchor-i2v',
  }),
  `${SCRATCH}/probe-anchor-i2v.mp4`,
);

console.log('PROBE_OK');
