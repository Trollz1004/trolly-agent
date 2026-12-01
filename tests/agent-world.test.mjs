import test from 'node:test';
import assert from 'node:assert/strict';

import { agentWorldLayout, accentFor, FORMATION_WIDTH } from '../src/lib/agent-world.ts';
import { defaultAgentProfiles } from '../src/lib/agency-roster.ts';

test('every local agency skill gets one station in the world', () => {
  const profiles = defaultAgentProfiles();
  const layout = agentWorldLayout(profiles);
  assert.equal(layout.length, profiles.length);
  assert.equal(new Set(layout.map((station) => station.id)).size, profiles.length);
});

test('the formation is a party block in front of the camera', () => {
  const layout = agentWorldLayout(defaultAgentProfiles());
  const tiers = [...new Set(layout.map((station) => station.tier))].sort();
  assert.deepEqual(tiers, [0, 1, 2]);

  for (const station of layout) {
    assert.ok(station.z > 0, `${station.id} must stand in front of the origin`);
    assert.ok(Math.abs(station.x) <= FORMATION_WIDTH / 2, `${station.id} is outside the formation`);
    assert.ok(station.scale > 0.7 && station.scale <= 1);
  }

  // Deeper tiers stand further back and slightly smaller, so depth reads.
  const depth = tiers.map((tier) => Math.min(...layout.filter((s) => s.tier === tier).map((s) => s.z)));
  assert.ok(depth[0] < depth[1] && depth[1] < depth[2]);
});

test('no two characters stand in the same spot', () => {
  const layout = agentWorldLayout(defaultAgentProfiles());
  const seen = new Set(layout.map((station) => `${station.x.toFixed(3)}:${station.z.toFixed(3)}`));
  assert.equal(seen.size, layout.length);
});

test('layout is deterministic and capped at the formation capacity', () => {
  assert.deepEqual(agentWorldLayout(defaultAgentProfiles()), agentWorldLayout(defaultAgentProfiles()));

  const crowded = Array.from({ length: 30 }, (_, index) => ({ id: `skill-${index}`, name: `Skill ${index}` }));
  assert.equal(agentWorldLayout(crowded).length, 17);
  assert.deepEqual(agentWorldLayout([]), []);
});

test('a lone skill stands centre stage', () => {
  const [station] = agentWorldLayout([{ id: 'engineering', name: 'Engineering' }]);
  assert.equal(station.x, 0);
  assert.equal(station.tier, 0);
  assert.equal(station.facing, 0);
});

test('skill colours are stable and named divisions keep their team colour', () => {
  assert.equal(accentFor('engineering'), 0x5eead4);
  assert.equal(accentFor('security'), 0xef4444);
  assert.equal(accentFor('unknown-skill'), accentFor('unknown-skill'));
  assert.equal(accentFor('skill-7'), accentFor('skill-7'));
});
