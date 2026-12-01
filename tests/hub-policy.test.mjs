import test from 'node:test';
import assert from 'node:assert/strict';

import { HUB_PANES, isAllowedHubUrl, isPrivateHubHost } from '../src/lib/hub-policy.ts';

test('every fixed Hub pane URL is allowed', () => {
  for (const pane of HUB_PANES) {
    if (!pane.url) continue;
    assert.equal(isAllowedHubUrl(pane.url), true, `${pane.id} must be allowed`);
  }
});

test('sign-in and private OpenBot addresses stay reachable', () => {
  assert.equal(isAllowedHubUrl('https://accounts.google.com/o/oauth2/v2/auth'), true);
  assert.equal(isAllowedHubUrl('https://appleid.apple.com/auth/authorize'), true);
  assert.equal(isAllowedHubUrl('http://127.0.0.1:8080'), true);
  assert.equal(isAllowedHubUrl('http://192.168.0.15:8090/robots'), true);
  assert.equal(isPrivateHubHost('[::1]'), true);
});

test('lookalike hosts, foreign hosts, and credentials are refused', () => {
  assert.equal(isAllowedHubUrl('https://evil.example'), false);
  assert.equal(isAllowedHubUrl('https://github.com.evil.example'), false);
  assert.equal(isAllowedHubUrl('https://notgithub.com'), false);
  assert.equal(isAllowedHubUrl('https://evil.example/?next=github.com'), false);
  assert.equal(isAllowedHubUrl('https://user:pass@github.com/'), false);
  assert.equal(isAllowedHubUrl('http://claude.ai/'), false, 'lane hosts must be https');
});

test('non-web schemes and link-local metadata are refused', () => {
  assert.equal(isAllowedHubUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedHubUrl('file:///C:/Windows/win.ini'), false);
  assert.equal(isAllowedHubUrl('data:text/html,hello'), false);
  assert.equal(isAllowedHubUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedHubUrl(''), false);
});
