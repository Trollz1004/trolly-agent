import test from 'node:test';
import assert from 'node:assert/strict';

import { AGENCY_PETS, FLOATING_PET_IDS, PET_POSES, pickPet } from '../src/lib/agency-pets.ts';

test('the floating cast has three pets with real purposes', () => {
  assert.deepEqual([...FLOATING_PET_IDS], ['hermes', 'codex', 'opencode']);
  for (const id of FLOATING_PET_IDS) {
    const pet = AGENCY_PETS.find((item) => item.id === id);
    assert.ok(pet, `${id} is missing from the cast`);
    assert.equal(pet.role, 'Floating pet');
    assert.ok(pet.purpose.length > 30, `${id} needs a real purpose`);
  }
  const ids = AGENCY_PETS.map((pet) => pet.id);
  assert.equal(new Set(ids).size, ids.length, 'pet ids stay unique');
});

test('pets have pose names but claim no lip-sync or mouse-follow', () => {
  for (const pose of ['idle', 'hop', 'sway', 'sleep']) {
    assert.ok(PET_POSES.includes(pose));
  }
  assert.equal(PET_POSES.includes('lipsync'), false);
  assert.equal(PET_POSES.includes('follow-mouse'), false);
});

test('lane names route to the right pet', () => {
  assert.equal(pickPet('ask opencode to review'), 'opencode');
  assert.equal(pickPet('codex take a look'), 'codex');
  assert.equal(pickPet('claude judge this'), 'claude');
  assert.equal(pickPet('draw me a cover'), 'creator');
  assert.equal(pickPet('hermes, clean now'), 'hermes');
  assert.equal(pickPet('just say hello'), 'vtuber');
});
