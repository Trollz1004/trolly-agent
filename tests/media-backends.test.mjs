import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MEDIA_BACKENDS,
  mediaBackendById,
  pickOnlineBackend,
  probeAllBackends,
  probeBackend,
} from '../src/lib/media-backends.ts';

test('the known backends are the local stack', () => {
  assert.deepEqual(MEDIA_BACKENDS.map((item) => item.id), ['comfyui', 'studio', 'maestro']);
  assert.equal(mediaBackendById('comfyui').baseUrl, 'http://127.0.0.1:8188');
  assert.equal(mediaBackendById('studio').baseUrl, 'http://127.0.0.1:8080');
  assert.equal(mediaBackendById('maestro').baseUrl, 'http://127.0.0.1:7860');
});

test('an unknown backend falls back to the local ComfyUI', () => {
  assert.equal(mediaBackendById('nope').id, 'comfyui');
});

test('only Maestro is a director backend', () => {
  const directors = MEDIA_BACKENDS.filter((item) => item.director);
  assert.deepEqual(directors.map((item) => item.id), ['maestro']);
});

test('a dead backend reports offline instead of throwing', async () => {
  const health = await probeBackend(
    { id: 'maestro', label: 'x', detail: 'x', baseUrl: 'http://127.0.0.1:9', openAiImages: true, director: true },
    800,
  );
  assert.equal(health.online, false);
  assert.deepEqual(health.models, []);
  assert.ok(health.error);
});

test('one dead backend does not hide the others', async () => {
  const health = await probeAllBackends();
  assert.equal(health.length, 3);
  for (const item of health) {
    assert.equal(typeof item.online, 'boolean');
    assert.equal(typeof item.detail, 'string');
  }
});

test('the first online backend is the one that gets picked', () => {
  const chosen = pickOnlineBackend([
    { id: 'comfyui', online: false, detail: 'down', models: [] },
    { id: 'studio', online: true, detail: 'up', models: ['pony.safetensors'] },
    { id: 'maestro', online: true, detail: 'up', models: [] },
  ]);
  assert.equal(chosen?.id, 'studio');
});

test('no online backend picks nothing rather than a broken one', () => {
  const chosen = pickOnlineBackend([
    { id: 'comfyui', online: false, detail: 'down', models: [] },
  ]);
  assert.equal(chosen, undefined);
});
