import test from 'node:test';
import assert from 'node:assert/strict';

import {
  requireImageCheckpoint,
  requireVideoCheckpoint,
} from '../src/lib/comfyui.ts';

test('an image job with no checkpoint fails with a message a person can act on', () => {
  assert.throws(() => requireImageCheckpoint(''), /No image checkpoint is installed/);
  assert.throws(() => requireImageCheckpoint(undefined), /No image checkpoint is installed/);
});

test('a video job with no checkpoint fails with a message a person can act on', () => {
  assert.throws(() => requireVideoCheckpoint(''), /No video checkpoint is installed/);
  assert.throws(() => requireVideoCheckpoint(undefined), /No video checkpoint is installed/);
});

test('a present checkpoint passes through untouched', () => {
  assert.equal(
    requireImageCheckpoint('ponyDiffusionV6XL_v6StartWithThisOne.safetensors'),
    'ponyDiffusionV6XL_v6StartWithThisOne.safetensors',
  );
  assert.equal(
    requireVideoCheckpoint('ltxv-2b-0.9.8-distilled-fp8.safetensors'),
    'ltxv-2b-0.9.8-distilled-fp8.safetensors',
  );
});
