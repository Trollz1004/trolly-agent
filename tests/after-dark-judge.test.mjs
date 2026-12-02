// The inspector's request shape and verdict handling, end to end against a
// stubbed Ollama. A flagged render is quarantined and alerted, never deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { AfterDarkSafetyInspector } from '../electron/main/after-dark-safety.ts';

/** A tiny stub Ollama that answers the judge request. */
function stubOllama(reply, capture) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      try { capture.push(JSON.parse(body)); } catch { /* ignore */ }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: { content: reply } }));
    });
  });
  return server;
}

async function withServer(reply, fn) {
  const capture = [];
  const server = stubOllama(reply, capture);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    return await fn(`http://127.0.0.1:${port}`, capture);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('the judge request sends the image in the images array and a string body', async () => {
  await withServer('{"safe":true,"reason":"ok"}', async (baseUrl, capture) => {
    const inspector = new AfterDarkSafetyInspector(baseUrl, 'judge-model', os.tmpdir());
    await inspector.assertSafe(Buffer.from('BYTES'));
    assert.equal(capture.length, 1);
    const body = capture[0];
    assert.equal(body.model, 'judge-model');
    const msg = body.messages[0];
    assert.equal(typeof msg.content, 'string', 'content must be a string for this Ollama build');
    assert.ok(Array.isArray(msg.images) && msg.images.length === 1, 'the image goes in the images array');
    assert.equal(msg.images[0], Buffer.from('BYTES').toString('base64'));
  });
});

test('a safe verdict passes through untouched', async () => {
  await withServer('{"safe":true,"reason":"adult consensual artwork"}', async (baseUrl) => {
    const inspector = new AfterDarkSafetyInspector(baseUrl, 'judge-model', os.tmpdir());
    await inspector.assertSafe(Buffer.from('BYTES'));
  });
});

test('a flagged render is quarantined, alerted, and NOT deleted', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-judge-'));
  const sent = [];
  await withServer('{"safe":false,"reason":"the subject could be read as under 21"}', async (baseUrl) => {
    const inspector = new AfterDarkSafetyInspector(
      baseUrl,
      'judge-model',
      dataDir,
      { sendText: async (alert) => { sent.push(alert); } },
    );
    await assert.rejects(
      () => inspector.assertSafe(Buffer.from('FLAGGED-BYTES'), { prompt: 'a portrait', userAccount: 'u@example.com' }),
      /locked evidence folder/i,
    );
  });

  // Josh is alerted, text only.
  assert.equal(sent.length, 1);
  assert.equal(sent[0].flagNumber, 'FLAG-0001');
  assert.equal(sent[0].reason, 'the subject could be read as under 21');

  // The image is kept, not deleted.
  const evidence = path.join(sent[0].evidencePath, 'evidence.bin');
  assert.ok(fs.existsSync(evidence), 'the flagged image must be preserved');
  assert.equal(fs.readFileSync(evidence, 'utf-8'), 'FLAGGED-BYTES');

  // The log line has the prompt and the account, and no image bytes.
  const log = fs.readFileSync(path.join(sent[0].evidencePath, 'safety.log'), 'utf-8');
  assert.match(log, /prompt: a portrait/);
  assert.match(log, /user_account: u@example\.com/);
  assert.ok(!log.includes('FLAGGED-BYTES'));
});

test('an unavailable judge fails closed and never claims the render was discarded', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"error":"boom"}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const inspector = new AfterDarkSafetyInspector(`http://127.0.0.1:${port}`, 'judge-model', os.tmpdir());
    await assert.rejects(
      () => inspector.assertSafe(Buffer.from('BYTES')),
      /unavailable or uncertain/i,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('a judge that cannot clear a render refuses to show it and does not delete it', async () => {
  // The old behaviour threw "the render was discarded without saving". That
  // violated Josh's rule: nothing is ever deleted. The inspector now signals
  // "unjudged" so the caller archives the bytes instead of dropping them.
  const { AfterDarkSafetyInspector } = await import('../electron/main/after-dark-safety.ts');
  const inspector = new AfterDarkSafetyInspector('http://127.0.0.1:1', 'no-such-model');

  await assert.rejects(
    () => inspector.assertSafe(Buffer.from('BYTES'), { prompt: 'a portrait' }),
    (error) => {
      assert.ok(error.unjudged === true, 'the error must be marked unjudged so the caller archives');
      assert.ok(!/discarded/.test(String(error.message)), 'the message must not claim the render was discarded');
      return true;
    },
  );
});
