import test from 'node:test';
import assert from 'node:assert/strict';

import { buildScenery, mixHex, sceneryVariants } from '../src/lib/scenery.ts';

test('a scenery is stable for the same world and variant', () => {
  const first = buildScenery('saltworks', 0);
  const second = buildScenery('saltworks', 0);
  assert.deepEqual(first, second);
});

test('different worlds get different scenery', () => {
  const a = buildScenery('saltworks', 0);
  const b = buildScenery('nightmarket', 0);
  assert.notEqual(a.id, b.id);
  assert.notDeepEqual(a.layers, b.layers);
});

test('rolling a variant changes the scenery but keeps the world id', () => {
  const first = buildScenery('saltworks', 0);
  const second = buildScenery('saltworks', 1);
  assert.notEqual(first.id, second.id);
  assert.equal(first.worldId, second.worldId);
});

test('a scenery has a sky, a horizon, layers, and props', () => {
  const scenery = buildScenery('saltworks', 0);
  assert.equal(scenery.sky.length, 2);
  assert.match(scenery.horizon, /^#[0-9a-f]{6}$/i);
  assert.ok(scenery.layers.length >= 4);
  assert.ok(scenery.props.count >= 1);
  assert.ok(scenery.fog > 0 && scenery.fog < 1);
});

test('layers are ordered back to front and carry parallax', () => {
  const scenery = buildScenery('saltworks', 0);
  for (let index = 1; index < scenery.layers.length; index += 1) {
    assert.ok(scenery.layers[index].depth >= scenery.layers[index - 1].depth);
  }
  const parallaxValues = scenery.layers.map((layer) => layer.parallax);
  assert.ok(Math.max(...parallaxValues) > Math.min(...parallaxValues));
});

test('mixHex blends two colours', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(mixHex('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
});

test('mixHex accepts shorthand hex', () => {
  assert.equal(mixHex('#000', '#fff', 0.5), '#808080');
});

test('sceneryVariants returns the requested count', () => {
  const variants = sceneryVariants('saltworks', 8);
  assert.equal(variants.length, 8);
  assert.equal(new Set(variants.map((item) => item.id)).size, 8);
});
