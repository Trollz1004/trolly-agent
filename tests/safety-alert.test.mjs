// The text-only alert to Josh carries the flag number and the time - never
// the picture, never the prompt, never a path.
import test from 'node:test';
import assert from 'node:assert/strict';

import { HermesSafetyAlerter } from '../electron/main/safety-alert.ts';

const alert = {
  flagNumber: 'FLAG-0007',
  kind: 'minor-risk',
  flaggedAt: '2026-12-01T19:00:00.000Z',
  userAccount: 'someone@example.com',
  reason: 'the subject could be read as under 21',
  evidencePath: 'C:/secret/evidence/FLAG-0007-2026-12-01',
};

test('the alert states the flag number and the time', () => {
  const text = HermesSafetyAlerter.formatAlert(alert);
  assert.match(text, /FLAG-0007/);
  assert.match(text, /2026-12-01T19:00:00\.000Z/);
  assert.match(text, /someone@example\.com/);
});

test('the alert carries no evidence path', () => {
  const text = HermesSafetyAlerter.formatAlert(alert);
  assert.ok(!text.includes('C:/secret/evidence'), 'the alert must not carry a filesystem path');
  assert.ok(!text.includes('FLAG-0007-2026-12-01/'), 'the alert must not carry the evidence folder');
});

test('the alert says the image was kept, not deleted', () => {
  const text = HermesSafetyAlerter.formatAlert(alert);
  assert.match(text, /not shown, shared, or deleted/i);
});
