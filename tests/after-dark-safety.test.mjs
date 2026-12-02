// TDD RED: generated media is inspected locally and fail-closed before delivery.
import test from 'node:test';
import assert from 'node:assert/strict';

import { parseAfterDarkSafetyVerdict } from '../src/lib/after-dark-safety.ts';

test('local output inspector accepts an explicit safe verdict', () => {
  const verdict = parseAfterDarkSafetyVerdict('{"safe":true,"reason":"adult consensual fictional artwork"}');
  assert.equal(verdict.safe, true);
  assert.equal(verdict.reason, 'adult consensual fictional artwork');
});

test('local output inspector rejects an unsafe verdict', () => {
  const verdict = parseAfterDarkSafetyVerdict('{"safe":false,"reason":"boundary violation"}');
  assert.equal(verdict.safe, false);
  assert.equal(verdict.reason, 'boundary violation');
});

test('the verdict keeps the reason so a flag can be logged without the image', () => {
  const verdict = parseAfterDarkSafetyVerdict('{"safe":false,"reason":"subject could be read as under 21"}');
  assert.equal(verdict.reason, 'subject could be read as under 21');
});

test('local output inspector fails closed on missing, ambiguous, or malformed answers', () => {
  for (const answer of ['', 'probably safe', '{"safe":"yes"}', '{}', 'not json']) {
    assert.throws(() => parseAfterDarkSafetyVerdict(answer), /safety/i);
  }
});
