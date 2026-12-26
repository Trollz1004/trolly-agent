// Images are checked before a byte is saved or returned. Video is marked unchecked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { ComfyClient } from '../electron/main/comfy.ts';

async function withComfy(filename, fn) {
  const history = { p1: { outputs: { 9: { images: [{ filename, subfolder: '', type: 'output' }] } } } };
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/view')) return res.end('RENDERED');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(req.url.startsWith('/prompt') ? { prompt_id: 'p1' } : history));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trolly-comfy-'));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`, dataDir);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('a checked image is saved, returned as a local file, and shown in the library', async () => {
  await withComfy('a.png', async (baseUrl, dataDir) => {
    const seen = [];
    const client = new ComfyClient(baseUrl, dataDir, { assertSafe: async (image, context) => { seen.push([String(image), context.prompt]); } });
    assert.equal((await client.outputs())[0].reviewed, false, 'an earlier file is not trusted');
    const out = await client.generate({ positive: 'a harbor', checkpoint: 'x.safetensors' });
    assert.deepEqual(seen, [['RENDERED', 'a harbor']]);
    assert.equal(out.reviewed, true);
    assert.match(out.url, /^file:/);
    assert.equal(fs.readFileSync(out.file, 'utf8'), 'RENDERED');
    assert.deepEqual(await client.outputs(), [{ filename: 'a.png', reviewed: true, url: out.url }]);
  });
});

test('a refused image is never written or returned', async () => {
  await withComfy('a.png', async (baseUrl, dataDir) => {
    const client = new ComfyClient(baseUrl, dataDir, { assertSafe: async () => { throw new Error('BLOCKED: test'); } });
    await assert.rejects(client.generate({ positive: 'a harbor', checkpoint: 'x.safetensors' }), /BLOCKED/);
    assert.equal(fs.existsSync(path.join(dataDir, 'artistry')), false);
    assert.equal((await client.outputs())[0].reviewed, false);
  });
});

test('video comes back marked as not checked, and a file name cannot leave the folder', async () => {
  await withComfy('../../clip.mp4', async (baseUrl, dataDir) => {
    const client = new ComfyClient(baseUrl, dataDir, { assertSafe: async () => assert.fail('video has no check') });
    const out = await client.generate({ positive: 'waves', mode: 'video' });
    assert.equal(out.reviewed, false);
    assert.equal(path.dirname(out.file), path.join(dataDir, 'artistry'));
  });
});
