import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildImg2ImgWorkflow,
  buildLtxImgToVideoWorkflow,
} from '../src/lib/comfyui.ts';

test('the image-to-image still encodes the anchor and re-samples it', () => {
  const graph = buildImg2ImgWorkflow({ positive: 'a woman', sourceImage: 'anchor.png' });
  const prompt = graph.prompt;
  assert.equal(prompt['4'].class_type, 'LoadImage');
  assert.equal(prompt['4'].inputs.image, 'anchor.png');
  assert.equal(prompt['5'].class_type, 'VAEEncode');
  assert.deepEqual(prompt['5'].inputs.pixels, ['4', 0]);
  assert.equal(prompt['6'].class_type, 'KSampler');
  assert.deepEqual(prompt['6'].inputs.latent_image, ['5', 0]);
  assert.equal(prompt['6'].inputs.denoise, 0.55);
  assert.equal(prompt['7'].class_type, 'VAEDecode');
  assert.equal(prompt['8'].class_type, 'SaveImage');
});

test('the image-to-image still needs an anchor', () => {
  assert.throws(
    () => buildImg2ImgWorkflow({ positive: 'a woman', sourceImage: '' }),
    /source image is required/,
  );
});

test('the image-to-image still rejects a denoise above one', () => {
  assert.throws(
    () => buildImg2ImgWorkflow({ positive: 'a woman', sourceImage: 'a.png', denoise: 1.5 }),
    /denoise must be 1 or less/,
  );
});

test('the image-to-image still keeps the safety negative', () => {
  const graph = buildImg2ImgWorkflow({ positive: 'a woman', sourceImage: 'a.png' });
  assert.ok(String(graph.prompt['3'].inputs.text).includes('low quality'));
});

test('the clip is conditioned on the anchor still', () => {
  const graph = buildLtxImgToVideoWorkflow({ positive: 'a woman', sourceImage: 'anchor.png' });
  const prompt = graph.prompt;
  assert.equal(prompt['6'].class_type, 'LoadImage');
  assert.equal(prompt['6'].inputs.image, 'anchor.png');
  assert.equal(prompt['7'].class_type, 'LTXVImgToVideo');
  assert.deepEqual(prompt['7'].inputs.image, ['6', 0]);
  assert.deepEqual(prompt['7'].inputs.vae, ['1', 2]);
  assert.deepEqual(prompt['8'].inputs.latent_image, ['7', 2]);
  assert.equal(prompt['10'].class_type, 'CreateVideo');
  assert.equal(prompt['11'].class_type, 'SaveVideo');
});

test('the clip needs an anchor', () => {
  assert.throws(
    () => buildLtxImgToVideoWorkflow({ positive: 'a woman', sourceImage: '' }),
    /source image is required/,
  );
});

test('the clip uses the standalone T5 encoder for the 0.9 build', () => {
  const graph = buildLtxImgToVideoWorkflow({ positive: 'a woman', sourceImage: 'a.png' });
  assert.equal(graph.prompt['2'].class_type, 'CLIPLoader');
  assert.equal(graph.prompt['2'].inputs.type, 'ltxv');
});
