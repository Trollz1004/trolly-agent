import test from 'node:test';
import assert from 'node:assert/strict';

import { agencyDivisions, fallbackSpecialist } from '../src/lib/agency-roster.ts';
import {
  customEndpointOrEmpty,
  defaultModelFor,
  harnessById,
  HARNESSES,
  REEF_MODEL,
  ADULT_WRITER_MODEL,
  UNCENSORED_MINIMAX_MODEL,
} from '../src/lib/harness.ts';
import { pandaAgencyRequest } from '../src/lib/panda-route.ts';

test('agency routing drops healthcare and stays local', () => {
  const names = agencyDivisions(['engineering', 'healthcare', 'healthcare-support', 'design']);
  assert.deepEqual(names, ['engineering', 'design']);
  const request = pandaAgencyRequest('review the login', names);
  assert.equal(request.constraints.local_only, true);
  assert.equal(request.pool.some((card) => /health/i.test(card.id)), false);
  assert.equal(fallbackSpecialist('fix the typescript bug'), 'engineering');
});

test('harness choices keep keys out of the app', () => {
assert.deepEqual(HARNESSES.map((item) => item.id), [
    'local',
    'omniroute',
    'opencode',
    'hermes',
    'minimax',
    'reef',
    'adult-writer',
    'custom',
    'anthropic',
    'deepseek',
    'freebuff',
    'ollama',
    'trolly-local-review',
  ]);
  assert.equal(harnessById('hermes').endpoint, 'http://127.0.0.1:8645/v1');
  assert.equal(harnessById('omniroute').endpoint, 'http://127.0.0.1:20128/v1');
  ]);
  assert.equal(harnessById('hermes').endpoint, 'http://127.0.0.1:8642/v1');
  assert.equal(harnessById('omniroute').endpoint, 'http://192.168.0.15:20128/v1');
  assert.equal(harnessById('local').adapter, 'ollama');
  assert.equal(harnessById('anthropic').endpoint, 'https://api.anthropic.com/v1');
  // Lanes may name the environment variable holding a key, never the key itself.
  for (const harness of HARNESSES) {
    if (harness.envKey) assert.match(harness.envKey, /^[A-Z][A-Z0-9_]*$/);
    assert.doesNotMatch(harness.endpoint, /api[_-]?key|sk-|secret/i);
  }
  assert.equal(harnessById('local').envKey, undefined);
  // Claude rides Hermes on the Max subscription, not a pasted account key. The dashboard on 9119 holds providers; 8642 serves the API.
  assert.equal(harnessById('hermes').localToken, 'trolly-local-review');
  assert.equal(harnessById('hermes').envKey, undefined);
  assert.equal(harnessById('anthropic').envKey, 'ANTHROPIC_API_KEY');  assert.equal(customEndpointOrEmpty('http://127.0.0.1:9119/'), 'http://127.0.0.1:9119');
  assert.equal(customEndpointOrEmpty('https://api.example.test/v1?api_key=secret'), '');
  assert.equal(customEndpointOrEmpty('https://user:pass@example.test/v1'), '');
});

test('the minimax harness uses the native Ollama API and the uncensored model', () => {
  const minimax = harnessById('minimax');
  assert.equal(minimax.adapter, 'ollama');
  assert.equal(minimax.endpoint, 'http://127.0.0.1:11434');
  assert.ok(!minimax.endpoint.endsWith('/v1'), 'the Ollama harness must not use an OpenAI-style path');
  assert.equal(defaultModelFor('minimax'), UNCENSORED_MINIMAX_MODEL);
  assert.equal(UNCENSORED_MINIMAX_MODEL, 'huaquoctoan123/minimax-m3.1-uncensored');
});

test('the local harness prefers the uncensored model when it is installed', () => {
  const available = ['robit/ornith-1.5-obliterated:9b', 'huaquoctoan123/minimax-m3.1-uncensored:latest'];
  assert.equal(defaultModelFor('local', available), 'huaquoctoan123/minimax-m3.1-uncensored:latest');
});

test('the reef and adult-writer harnesses use the native Ollama API', () => {
  for (const id of ['minimax', 'reef', 'adult-writer']) {
    const harness = harnessById(id);
    assert.equal(harness.adapter, 'ollama');
    assert.ok(!harness.endpoint.endsWith('/v1'));
  }
  assert.equal(defaultModelFor('reef'), REEF_MODEL);
  assert.equal(defaultModelFor('adult-writer'), ADULT_WRITER_MODEL);
});
