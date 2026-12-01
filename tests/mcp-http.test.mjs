import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import { McpHttpClient } from '../src/lib/mcp-client.ts';

/** A minimal Streamable-HTTP MCP server: JSON for most calls, SSE for tools/list. */
async function fakeServer() {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const message = JSON.parse(body || '{}');
      if (message.method !== 'initialize' && req.headers['mcp-session-id'] !== 'sess-1') {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'missing session' }));
        return;
      }
      if (message.method === 'initialize') {
        res.writeHead(200, { 'content-type': 'application/json', 'mcp-session-id': 'sess-1' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result: { serverInfo: { name: 'fake', version: '1' } } }));
        return;
      }
      if (message.method === 'notifications/initialized') {
        res.writeHead(202);
        res.end();
        return;
      }
      if (message.method === 'tools/list') {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.end(`data: ${JSON.stringify({ jsonrpc: '2.0', id: message.id, result: { tools: [{ name: 'ping' }] } })}\n\n`);
        return;
      }
      if (message.method === 'tools/call') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: message.id,
            result: { content: [{ type: 'text', text: `pong:${message.params?.arguments?.word ?? ''}` }] },
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/mcp`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('HTTP MCP connects, lists tools over SSE, and calls a tool with the session id', async () => {
  const fake = await fakeServer();
  try {
    const client = new McpHttpClient({ url: fake.url, timeoutMs: 5000 });
    const info = await client.connect();
    assert.equal(info.serverInfo.name, 'fake');
    assert.deepEqual(await client.listTools(), [{ name: 'ping' }]);
    const result = await client.callTool('ping', { word: 'hi' });
    assert.equal(result.content[0].text, 'pong:hi');
    await client.close();
  } finally {
    await fake.close();
  }
});

test('HTTP MCP accepts only credential-free http(s) URLs', () => {
  assert.throws(() => new McpHttpClient({ url: 'ftp://example.com/mcp' }), /valid http/);
  assert.throws(() => new McpHttpClient({ url: 'https://user:pass@example.com/mcp' }), /valid http/);
  assert.throws(() => new McpHttpClient({ url: 'not a url' }), /valid http/);
});
