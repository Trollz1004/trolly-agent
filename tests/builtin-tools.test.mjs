import test from 'node:test';
import assert from 'node:assert/strict';

import {
  builtinTools,
  runBuiltinTool,
  WORLD_LOREBOOK_TOOL,
  WORLD_SCENERY_TOOL,
  WORLD_TOOL_LIST,
} from '../src/lib/builtin-tools.ts';
import { buildPresetWorlds } from '../src/lib/worlds.ts';
import { buildScenery } from '../src/lib/scenery.ts';
import { emptyGraph } from '../src/lib/session-memory.ts';

const worlds = buildPresetWorlds().map((world) => ({
  world,
  scenery: buildScenery(world.id, 0),
  assets: [],
}));

const context = {
  worlds,
  graph: emptyGraph(),
  scenery: (worldId, variant) => buildScenery(worldId, variant),
};

test('the tool list is stable and namespaced', () => {
  const tools = builtinTools(context);
  const names = tools.map((tool) => tool.name);
  assert.deepEqual(names, [
    WORLD_TOOL_LIST,
    WORLD_LOREBOOK_TOOL,
    WORLD_SCENERY_TOOL,
    'memory_remember',
    'memory_search',
    'memory_note',
  ]);
  for (const tool of tools) {
    assert.equal(tool.parameters.type, 'object');
    assert.ok(tool.description.length > 10);
  }
});

test('the world list tool reports every world', () => {
  const result = runBuiltinTool(context, WORLD_TOOL_LIST, {});
  assert.equal(result.data.length, 10);
  assert.ok(result.text.includes('saltworks'));
});

test('the lorebook tool returns the character and the keywords', () => {
  const result = runBuiltinTool(context, WORLD_LOREBOOK_TOOL, { worldId: 'saltworks' });
  assert.equal(result.data.title, 'The Saltworks Ledger');
  assert.equal(result.data.lorebooks.length, 1);
  const subject = result.data.lorebooks[0].subject;
  assert.ok(subject.age >= 21);
  assert.ok(result.data.lorebooks[0].keywords.includes('ledger'));
});

test('the lorebook tool refuses an unknown world', () => {
  assert.throws(() => runBuiltinTool(context, WORLD_LOREBOOK_TOOL, { worldId: 'nope' }), /Unknown world/);
});

test('the scenery tool returns a scenery for a world and variant', () => {
  const result = runBuiltinTool(context, WORLD_SCENERY_TOOL, { worldId: 'saltworks', variant: 2 });
  assert.equal(result.data.id, 'saltworks-2');
  assert.ok(result.data.layers.length > 0);
});

test('an unknown tool is an error, never a silent success', () => {
  assert.throws(() => runBuiltinTool(context, 'not_a_tool', {}), /Unknown built-in tool/);
});

test('the memory tools report what they will do', () => {
  const remember = runBuiltinTool(context, 'memory_remember', { kind: 'fact', title: 'Ledger', content: 'x' });
  assert.equal(remember.data.title, 'Ledger');
  const search = runBuiltinTool(context, 'memory_search', { query: 'ledger' });
  assert.equal(search.data.query, 'ledger');
  const note = runBuiltinTool(context, 'memory_note', { text: 'found the key' });
  assert.equal(note.data.text, 'found the key');
});
