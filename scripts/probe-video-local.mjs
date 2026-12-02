/**
 * Real local LTX-Video render against the running ComfyUI.
 *
 * Proves the 0.9 chain the app now builds: standalone T5, plain KSampler.
 *
 * Usage: node scripts/probe-video-local.mjs "prompt" [outfile]
 */
import fs from 'node:fs';
import path from 'node:path';

import { buildLtxVideoWorkflow } from '../src/lib/comfyui.ts';

const prompt = process.argv[2] || 'a red ball rolling slowly across a wooden floor, cinematic';
const outFile = process.argv[3] || 'probe-local-video.mp4';

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';

const graph = buildLtxVideoWorkflow({
  positive: prompt,
  width: 512,
  height: 512,
  length: 25,
  frameRate: 25,
  steps: 8,
  cfg: 3.0,
  seed: 4242,
  filenamePrefix: 'probe-ltx',
});

const submit = await fetch(`${COMFY}/prompt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(graph),
});
if (!submit.ok) {
  throw new Error(`submit failed ${submit.status}: ${(await submit.text()).slice(0, 500)}`);
}
const { prompt_id: promptId } = await submit.json();
console.log('submitted', promptId);

const deadline = Date.now() + 900_000;
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 3000));
  const res = await fetch(`${COMFY}/history/${promptId}`);
  if (!res.ok) continue;
  const history = await res.json();
  const entry = history[promptId];
  if (entry?.status?.status_str === 'error') {
    throw new Error(`render error: ${JSON.stringify(entry.status.messages).slice(0, 600)}`);
  }
  const videos = [];
  for (const node of Object.values(entry?.outputs ?? {})) {
    for (const video of node?.videos ?? []) videos.push(video);
    for (const image of node?.images ?? []) videos.push(image);
  }
  if (!videos.length) continue;
  const video = videos[0];
  const view = `${COMFY}/view?filename=${encodeURIComponent(video.filename)}&subfolder=${encodeURIComponent(video.subfolder || '')}&type=${video.type || 'output'}`;
  const file = await fetch(view);
  const bytes = Buffer.from(await file.arrayBuffer());
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, bytes);
  console.log(`SAVED ${outFile} (${bytes.length} bytes) from ${video.filename}`);
  console.log('PROBE_OK');
  process.exit(0);
}
throw new Error('timed out waiting for the local video render');
