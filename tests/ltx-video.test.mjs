import test from 'node:test';
import assert from 'node:assert/strict';

import { buildLtxVideoWorkflow, buildLtxvVideoWorkflow, isLtx09Checkpoint } from '../src/lib/comfyui.ts';

test('the 0.9 chain uses a standalone T5 and a plain KSampler', () => {
  const graph = buildLtxVideoWorkflow({ positive: 'a red ball rolling' });
  const prompt = graph.prompt;
  assert.equal(prompt['1'].class_type, 'CheckpointLoaderSimple');
  assert.equal(prompt['2'].class_type, 'CLIPLoader');
  assert.equal(prompt['2'].inputs.type, 'ltxv');
  assert.equal(prompt['7'].class_type, 'KSampler');
  assert.equal(prompt['8'].class_type, 'VAEDecode');
  assert.equal(prompt['9'].class_type, 'CreateVideo');
  assert.equal(prompt['10'].class_type, 'SaveVideo');
  // The 2.3 chain has the guider/sigmas nodes; the 0.9 chain must not.
  assert.equal(prompt['8'] && prompt['8'].class_type === 'CFGGuider', false);
});

test('the 0.9 chain keeps the safety negative', () => {
  const graph = buildLtxVideoWorkflow({ positive: 'a red ball rolling' });
  const negative = String(graph.prompt['4'].inputs.text);
  assert.ok(negative.includes('low quality'));
});

test('the 0.9 chain refuses an empty prompt', () => {
  assert.throws(() => buildLtxVideoWorkflow({ positive: '  ' }), /positive prompt/);
});

test('the 0.9 chain rejects a non-positive size', () => {
  assert.throws(() => buildLtxVideoWorkflow({ positive: 'x', width: 0 }), /width/);
  assert.throws(() => buildLtxVideoWorkflow({ positive: 'x', length: -1 }), /length/);
});

test('the 2.3 chain is still the guider and sigmas one', () => {
  const graph = buildLtxvVideoWorkflow({ positive: 'a red ball rolling' });
  assert.equal(graph.prompt['2'].class_type, 'LTXAVTextEncoderLoader');
  assert.equal(graph.prompt['8'].class_type, 'CFGGuider');
  assert.equal(graph.prompt['12'].class_type, 'SamplerCustomAdvanced');
});

test('checkpoint detection separates the 0.9 build from 2.3', () => {
  assert.equal(isLtx09Checkpoint('ltxv-2b-0.9.8-distilled-fp8.safetensors'), true);
  assert.equal(isLtx09Checkpoint('ltxv-2b-0.9.6-distilled-04-25.safetensors'), true);
  assert.equal(isLtx09Checkpoint('ltx-2.3-22b-distilled-fp8.safetensors'), false);
  assert.equal(isLtx09Checkpoint('ponyDiffusionV6XL_v6StartWithThisOne.safetensors'), false);
  assert.equal(isLtx09Checkpoint(''), false);
});
