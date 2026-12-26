import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { StudioStore } from '../electron/main/studio.ts';

const temporaryPaths = [];

afterEach(() => {
  for (const dir of temporaryPaths.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function tmpDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-studio-'));
  temporaryPaths.push(dir);
  return dir;
}

test('studio refuses data inside the application source tree', () => {
  const sourceRoot = process.cwd();
  assert.throws(
    () => new StudioStore(path.join(sourceRoot, 'data', 'studio'), { seedDefaults: false, sourceRoot }),
    /outside/i,
  );
});

test('actors, garments, and scenes round-trip through the admin store', () => {
  const dir = tmpDir();
  const store = new StudioStore(dir, { seedDefaults: false });
  assert.deepEqual(store.read(), { actors: [], garments: [], scenes: [], activeActorId: null });

  const garment = store.saveGarment({ name: 'Scarlet dress', category: 'dress', color: '#e11d48', scale: 1 });
  const scene = store.saveScene({ name: 'Neon stage', background: '#0d0714', accent: '#67e8f9', lightIntensity: 1.2 });
  const actor = store.saveActor({
    name: 'Trolly', role: 'actress', modelPath: path.join(dir, 'trolly.vrm'),
    hair: { color: '#f3f5f7', length: 1.2, volume: 1 }, smile: 0.5,
    garmentIds: [garment.id], sceneId: scene.id,
  });
  const duplicate = store.saveGarment({ name: 'Scarlet dress', category: 'dress', color: '#e11d48', scale: 1 });
  assert.equal(duplicate.id, garment.id, 'same named garment updates rather than duplicates');
  assert.equal(store.read().garments.length, 1);

  const reopened = new StudioStore(dir, { seedDefaults: false }).read();
  assert.equal(reopened.actors.length, 1);
  assert.equal(reopened.garments.length, 1);
  assert.equal(reopened.scenes.length, 1);
  assert.equal(reopened.actors[0].garmentIds[0], garment.id);
  assert.equal(reopened.activeActorId, actor.id);
});

test('uploaded artwork and VRM files stay inside the studio asset folder', () => {
  const dir = tmpDir();
  const store = new StudioStore(dir, { seedDefaults: false });
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const uploaded = store.uploadAsset({ name: 'jacket.png', dataBase64: png.toString('base64'), kind: 'image' });
  assert.equal(path.dirname(uploaded.path), path.join(path.resolve(dir), 'assets'));
  assert.ok(uploaded.path.startsWith(path.resolve(dir)));
  assert.equal(fs.readFileSync(uploaded.path).length, png.length);
  const read = store.readAsset(uploaded.path);
  assert.equal(Buffer.from(read.dataBase64, 'base64').length, png.length);
  assert.throws(() => store.uploadAsset({ name: 'bad.exe', dataBase64: png.toString('base64'), kind: 'image' }), /image/i);
});

test('a closet from an older version keeps a backup and drops unknown categories', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'studio.json');
  const old = JSON.stringify({
    garments: [
      { id: 'g1', name: 'Cap', category: 'hat', color: '#111111', scale: 1 },
      { id: 'g2', name: 'Old piece', category: 'retired', color: '#111111', scale: 1 },
    ],
    actors: [{ id: 'a1', name: 'Trolly', garmentIds: ['g1', 'g2'] }],
    scenes: [],
    activeActorId: 'a1',
  });
  fs.writeFileSync(file, old);
  const doc = new StudioStore(dir, { seedDefaults: false }).read();
  assert.deepEqual(doc.garments.map((item) => item.id), ['g1']);
  assert.deepEqual(doc.actors[0].garmentIds, ['g1']);
  assert.equal(fs.readFileSync(`${file}.before-category-cleanup.json`, 'utf8'), old);
});

test('the default closet dresses the default actor', () => {
  const doc = new StudioStore(tmpDir()).read();
  const worn = doc.garments.filter((item) => doc.actors[0].garmentIds.includes(item.id));
  assert.deepEqual(worn.map((item) => item.category), ['dress']);
});
