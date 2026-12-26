import test from 'node:test';
import assert from 'node:assert/strict';

import {
  assertCleanPrompt,
  assertCleanResponse,
  assertCleanToolOutput,
  assertMcpToolOutput,
  assertStandardMediaPrompt,
  containsExplicitText,
} from '../src/lib/content-policy.ts';

test('the text filter blocks restricted requests and allows ordinary text', () => {
  assert.equal(containsExplicitText('Write a short weather report.'), false);
  assert.doesNotThrow(() => assertCleanPrompt('Write a short weather report.'));
  assert.throws(() => assertCleanPrompt('NSFW'), /Trolly blocked this request/);
});

test('response and tool-output guards fail closed before returning text', () => {
  assert.throws(() => assertCleanResponse('NSFW'), /No response was shown/);
  assert.throws(() => assertCleanToolOutput('NSFW'), /No output was shown/);
});

test('media prompts block explicit, under-21, and gore terms', () => {
  assert.doesNotThrow(() => assertStandardMediaPrompt('A quiet mountain landscape at sunrise.'));
  for (const prompt of ['A child at a birthday party.', 'NSFW', 'gore']) {
    assert.throws(() => assertStandardMediaPrompt(prompt), /Trolly blocked this media prompt/);
  }
});

test('MCP text output is always screened, with no setting that relaxes it', () => {
  assert.equal(assertMcpToolOutput.length, 1);
  assert.doesNotThrow(() => assertMcpToolOutput('A mountain landscape.'));
  assert.throws(() => assertMcpToolOutput('NSFW'), /No output was shown/);
  assert.throws(() => assertMcpToolOutput('gore'), /restricted-content filter/);
});
