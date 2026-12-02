import test from 'node:test';
import assert from 'node:assert/strict';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

import { WorldStore } from '../electron/main/worlds.ts';
import { buildPresetWorlds } from '../src/lib/worlds.ts';
import { buildScenery } from '../src/lib/scenery.ts';

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-worlds-'));
}

test('the store seeds the ten preset worlds on first use', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  const worlds = store.read();
  assert.equal(worlds.length, 10);
  assert.equal(worlds[0].world.id, 'saltworks');
  assert.equal(worlds[0].scenery.worldId, 'saltworks');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the store refuses a data directory inside the source tree', () => {
  const inside = path.join(HERE, 'worlds-inside-source');
  assert.throws(() => new WorldStore(inside, { sourceRoot: HERE }), /outside the application source tree/);
  assert.throws(() => new WorldStore(inside, { sourceRoot: HERE }), /outside the application source tree/);
});

test('rolling the scenery changes the variant and keeps the world', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  const before = store.get('saltworks').scenery.id;
  const after = store.setScenery('saltworks', 3).scenery.id;
  assert.notEqual(before, after);
  assert.equal(store.get('saltworks').scenery.id, 'saltworks-3');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an unknown world is an error', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  assert.throws(() => store.setScenery('nope', 1), /Unknown world/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a generated asset is recorded against its lorebook', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  const world = store.get('saltworks');
  const lorebookId = world.world.lorebooks[0].id;
  store.addAsset({
    kind: 'image',
    lorebookId,
    index: 0,
    file: 'C:/tmp/one.png',
    url: 'file:///C:/tmp/one.png',
    seed: 42,
    prompt: 'a test',
    createdAt: new Date().toISOString(),
  });
  assert.equal(store.get('saltworks').assets.length, 1);
  assert.equal(store.get('saltworks').assets[0].seed, 42);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an asset for an unknown lorebook is an error', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  assert.throws(() => store.addAsset({
    kind: 'image', lorebookId: 'nope', index: 0, file: 'x', url: 'x', seed: 1,
    prompt: '', createdAt: new Date().toISOString(),
  }), /Unknown lorebook/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the store persists across a new instance', () => {
  const dir = tempDir();
  const store = new WorldStore(dir, { sourceRoot: HERE });
  store.setScenery('saltworks', 5);
  const reopened = new WorldStore(dir, { sourceRoot: HERE });
  assert.equal(reopened.get('saltworks').scenery.id, 'saltworks-5');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the preset worlds carry the same scenery the app renders', () => {
  const world = buildPresetWorlds()[0];
  const scenery = buildScenery(world.id, 0);
  assert.equal(scenery.worldId, world.id);
  assert.equal(scenery.mode, '2d');
});
