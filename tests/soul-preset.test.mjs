import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { loadSoulPresetFile, parseSoulPreset, saveSoulPresetFile } from '../src/lib/soul-preset.ts';

test('a .soul preset applies Lora weights, avatar, and memory context', () => {
  const preset = parseSoulPreset({
    id: 'sunny-01',
    name: 'Sunny',
    loraWeights: { style: 0.4 },
    avatarModel: 'hermes-pet',
    memoryContext: ['likes yellow'],
  });

  assert.equal(preset.name, 'Sunny');
  assert.equal(preset.loraWeights.style, 0.4);
  assert.equal(preset.avatarModel, 'hermes-pet');
  assert.deepEqual(preset.memoryContext, ['likes yellow']);
});

test('a .soul file loads only from inside the data directory', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-souls-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-outside-'));
  const preset = {
    id: 'sunny-01',
    name: 'Sunny',
    loraWeights: { style: 0.4 },
    avatarModel: 'hermes-pet',
    memoryContext: ['likes yellow'],
  };
  fs.writeFileSync(path.join(dataDir, 'sunny.soul'), JSON.stringify(preset));
  fs.writeFileSync(path.join(outside, 'sunny.soul'), JSON.stringify(preset));

  assert.equal(loadSoulPresetFile(dataDir, 'sunny.soul').name, 'Sunny');
  assert.throws(() => loadSoulPresetFile(dataDir, path.join(outside, 'sunny.soul')), /inside the data directory/);
});

test('save and load both redact filtered memory and stay in the data directory', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-soul-save-'));
  const preset = {
    id: 'note-01',
    name: 'Note',
    loraWeights: {},
    avatarModel: 'hermes-pet',
    memoryContext: ['likes yellow', 'NSFW'],
  };

  saveSoulPresetFile(dataDir, preset);
  const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'note-01.soul'), 'utf8'));
  assert.deepEqual(saved.memoryContext, ['likes yellow', '[redacted]']);

  fs.writeFileSync(path.join(dataDir, 'raw.soul'), JSON.stringify(preset));
  assert.deepEqual(loadSoulPresetFile(dataDir, 'raw.soul').memoryContext, ['likes yellow', '[redacted]']);
  assert.throws(() => saveSoulPresetFile(dataDir, { ...preset, id: '../escape' }), /inside the data directory/);
});

test('a preset without readable memory is refused with a plain message', () => {
  assert.throws(() => parseSoulPreset({ id: 'x', name: 'X', loraWeights: {}, avatarModel: 'hermes-pet' }), /cannot load it/);
});
