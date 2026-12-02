/**
 * Real video generation probe against the running ComfyUI or the cloud gateway.
 *
 * Usage: node scripts/probe-video.mjs "prompt" [outfile] [backend]
 *   backend: cloud (default) | comfyui
 */
import fs from 'node:fs';
import path from 'node:path';

const prompt = process.argv[2] || 'a red ball rolling slowly across a wooden floor, cinematic';
const outFile = process.argv[3] || 'probe-video.mp4';
const backend = process.argv[4] || 'cloud';

const COMFY = process.env.TROLLY_COMFY_URL || 'http://127.0.0.1:8188';
const CLOUD = process.env.TROLLY_CLOUD_MEDIA_URL || 'http://192.168.0.15:20128/v1';
const CLOUD_KEY = process.env.OMNIROUTE_API_KEY || process.env.TROLLY_CLOUD_MEDIA_KEY || '';

function headers() {
  const value = { 'Content-Type': 'application/json' };
  if (CLOUD_KEY) value.Authorization = `Bearer ${CLOUD_KEY}`;
  return value;
}

async function runCloud() {
  const res = await fetch(`${CLOUD}/videos/generations`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      model: process.env.TROLLY_CLOUD_VIDEO_MODEL || 'gc/grok-imagine-video',
      prompt,
      duration: 4,
    }),
  });
  if (!res.ok) throw new Error(`cloud video failed ${res.status}: ${(await res.text()).slice(0, 300)}`);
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
    if (!file.ok) throw new Error(`download failed ${file.status}`);
    const bytes = Buffer.from(await file.arrayBuffer());
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, bytes);
    console.log(`SAVED ${outFile} (${bytes.length} bytes) from ${first.url}`);
    return true;
  }
  throw new Error('cloud returned no clip');
}

async function runComfy() {
  const res = await fetch(`${COMFY}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: { '1': { class_type: 'Note', inputs: {} } } }),
  }).catch(() => null);
  if (!res) throw new Error('ComfyUI is not reachable.');
  console.log('ComfyUI reachable, but no local video checkpoint is installed yet.');
  console.log('The cloud path is the working video backend on this machine.');
  return false;
}

const ok = backend === 'comfyui' ? await runComfy() : await runCloud();
console.log(ok ? 'PROBE_OK' : 'PROBE_NO_LOCAL_VIDEO');
process.exit(ok ? 0 : 1);
