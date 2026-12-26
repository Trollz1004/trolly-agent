import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';

import { AvatarWardrobe, baseCoverage, buildGarmentSpec, normalizeHairSettings, normalizeHexColor, safeGarmentSpecs, shouldHideBaseShoes } from '../src/lib/avatar-wardrobe.ts';

test('replacement shoes hide only the original footwear', () => {
  assert.equal(shouldHideBaseShoes('N00_008_01_Shoes_01_CLOTH'), true);
  assert.equal(shouldHideBaseShoes('N00_000_Hair_00_HAIR'), false);
  assert.equal(buildGarmentSpec('shoes', 1.6).pieces.length, 2);
  assert.deepEqual(buildGarmentSpec('shoes', 1.6).pieces.map((piece) => piece.bone), ['leftFoot', 'rightFoot']);
});

test('base clothing counts only when it is recognised', () => {
  assert.equal(baseCoverage(['N00_010_01_Onepiece_00_CLOTH']), 'full');
  assert.equal(baseCoverage(['N00_007_02_Tops_01_CLOTH_01', 'N00_001_01_Bottoms_01_CLOTH']), 'full');
  assert.equal(baseCoverage(['N00_007_02_Tops_01_CLOTH_01']), 'partial');
  assert.equal(baseCoverage(['N00_008_01_Shoes_01_CLOTH']), 'none');
  assert.equal(baseCoverage(['N00_000_00_Body_00_SKIN', 'custom']), 'none');
});

function dressedModel(names) {
  const scene = new THREE.Scene();
  const model = new THREE.Group();
  scene.add(model);
  const materials = names.map((name) => {
    const material = new THREE.MeshStandardMaterial({ name });
    model.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
    return material;
  });
  const wardrobe = new AvatarWardrobe();
  wardrobe.attach(model, null, 1.6);
  const pieces = () => {
    let count = 0;
    scene.traverse((object) => { if (object.userData.wardrobe) count += 1; });
    return count;
  };
  return { wardrobe, materials, pieces };
}

test('chosen pieces go over the original clothes, and only shoes are swapped', () => {
  const { wardrobe, materials, pieces } = dressedModel(['Tops_CLOTH', 'Bottoms_CLOTH', 'Shoes_CLOTH']);
  assert.equal(wardrobe.safeReady, true);
  assert.equal(pieces(), 0);
  for (const category of ['hat', 'top', 'dress', 'shoes']) {
    wardrobe.applyGarment({ id: category, category, color: '#111111', scale: 1 });
  }
  assert.deepEqual(materials.map((item) => item.visible), [true, true, false]);
  wardrobe.clearGarments();
  assert.deepEqual(materials.map((item) => item.visible), [true, true, true]);
  assert.equal(pieces(), 0);
});

test('a partly dressed model gets a dress and shoes, and an unknown one stays covered', () => {
  const partial = dressedModel(['Tops_CLOTH']);
  assert.equal(partial.wardrobe.safeReady, true);
  assert.equal(partial.pieces(), 3);
  partial.wardrobe.applyGarment({ id: 'd', category: 'dress', color: '#111111', scale: 1 });
  assert.equal(partial.pieces(), 3, 'the chosen dress replaces the fallback dress');
  partial.wardrobe.clearGarments();
  assert.equal(partial.pieces(), 3, 'clearing the outfit brings the fallback back');
  assert.equal(dressedModel(['mystery']).wardrobe.safeReady, false);
});

test('wardrobe supports hats, tops, dresses, and shoes as fitted primitives', () => {
  assert.equal(buildGarmentSpec('hat', 1.6).pieces.length, 2);
  assert.equal(buildGarmentSpec('top', 1.6).pieces.length, 1);
  assert.equal(buildGarmentSpec('dress', 1.6).pieces.length, 1);
});

test('the fallback outfit is an opaque dress and shoes', () => {
  const safe = safeGarmentSpecs(1.6);
  assert.deepEqual(safe.map((item) => item.shape), ['dress', 'shoes']);
  assert.equal(safe[0].shape, 'dress');
  assert.ok(safe[0].pieces[0].scale[1] >= 0.7, 'safe dress reaches below the hips');
});

test('garment fitting scales with the avatar instead of hardcoded model sizes', () => {
  const small = buildGarmentSpec('top', 1.2);
  const tall = buildGarmentSpec('top', 1.8);
  assert.ok(tall.pieces[0].scale[0] > small.pieces[0].scale[0]);
  assert.ok(Math.abs(tall.pieces[0].position[1]) > Math.abs(small.pieces[0].position[1]));
});

test('hat crown is a cap, not a top hat', () => {
  const h = 1.6;
  const crown = buildGarmentSpec('hat', h).pieces[0];
  assert.ok(crown.scale[1] <= h * 0.06, 'crown height must stay close to the head');
  const brim = buildGarmentSpec('hat', h).pieces[1];
  assert.ok(brim.position[1] >= h * 0.04, 'brim must sit on the skull');
  assert.ok(brim.scale[0] <= h * 0.18, 'brim must not flare like a top hat');
});

test('safe dress covers chest to below the hips and shoes sit at foot level', () => {
  const h = 1.6;
  const dress = buildGarmentSpec('dress', h).pieces[0];
  const top = dress.position[1] + dress.scale[1] / 2;
  const bottom = dress.position[1] - dress.scale[1] / 2;
  assert.ok(top >= -h * 0.05, `dress top ${top} must reach the chest`);
  assert.ok(bottom <= -h * 0.45, `dress bottom ${bottom} must pass the hips`);
  for (const shoe of buildGarmentSpec('shoes', h).pieces) assert.ok(shoe.position[1] <= 0);
});

test('hair and garment colors are bounded and normalized', () => {
  assert.equal(normalizeHexColor('#e11d48'), '#e11d48');
  assert.equal(normalizeHexColor('red'), '#fb7185');
  const hair = normalizeHairSettings({ color: '#fff', length: 9, volume: -2 });
  assert.equal(hair.color, '#ffffff');
  assert.equal(hair.length, 1.6);
  assert.equal(hair.volume, 0.7);
});
