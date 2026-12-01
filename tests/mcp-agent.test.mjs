import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildToolPrompt,
  parseToolCall,
  qualifyToolName,
  runMcpAgent,
} from '../electron/main/mcp-agent.ts';

test('tool calls parse from bare or fenced JSON, and prose is not a call', () => {
  assert.deepEqual(parseToolCall('{"tool":"files__read","arguments":{"path":"README.md"}}'), {
    id: 'files__read',
    arguments: { path: 'README.md' },
  });
  assert.deepEqual(parseToolCall('```json\n{"tool":"files__read"}\n```'), {
    id: 'files__read',
    arguments: {},
  });
  assert.equal(parseToolCall('Sure, I will read that now.'), null);
  assert.equal(parseToolCall('{"answer":42}'), null);
  assert.equal(parseToolCall('{"tool":42}'), null);
});

test('tool ids are qualified per server', () => {
  assert.equal(qualifyToolName('files', 'read-file'), 'files__read_file');
  assert.equal(qualifyToolName('comfyui-mcp', 'queue_prompt'), 'comfyui_mcp__queue_prompt');
});

test('the tool prompt lists tools and forbids invented results', () => {
  const prompt = buildToolPrompt([{ id: 'files__read', server: 'files', name: 'read', description: 'Read a file' }]);
  assert.match(prompt, /TOOL USE/);
  assert.match(prompt, /files__read/);
  assert.match(prompt, /Never invent a tool result/i);
});

test('the agent runs a tool, feeds the result back, then answers', async () => {
  const replies = ['{"tool":"files__read","arguments":{"path":"README.md"}}', 'The README is short.'];
  const calls = [];
  const result = await runMcpAgent({
    system: 'You are Trolly.',
    history: [{ role: 'user', content: 'read the readme' }],
    tools: [{ id: 'files__read', server: 'files', name: 'read', description: 'Read a file' }],
    chat: async () => replies.shift(),
    callTool: async (server, name, args) => {
      calls.push([server, name, args]);
      return 'hello';
    },
  });
  assert.equal(result.reply, 'The README is short.');
  assert.equal(result.stopped, 'final');
  assert.equal(result.steps.length, 1);
  assert.deepEqual(calls, [['files', 'read', { path: 'README.md' }]]);
});

test('an unknown tool is corrected without calling anything', async () => {
  const replies = ['{"tool":"ghost__tool","arguments":{}}', 'Done.'];
  let calls = 0;
  const result = await runMcpAgent({
    system: '',
    history: [{ role: 'user', content: 'go' }],
    tools: [{ id: 'files__read', server: 'files', name: 'read', description: '' }],
    chat: async () => replies.shift(),
    callTool: async () => {
      calls += 1;
      return '';
    },
  });
  assert.equal(result.reply, 'Done.');
  assert.equal(result.steps.length, 0);
  assert.equal(calls, 0);
});

test('a tool that throws becomes an ERROR result, not a crash', async () => {
  const replies = ['{"tool":"files__read","arguments":{}}', 'That failed.'];
  const result = await runMcpAgent({
    system: '',
    history: [{ role: 'user', content: 'go' }],
    tools: [{ id: 'files__read', server: 'files', name: 'read', description: '' }],
    chat: async () => replies.shift(),
    callTool: async () => {
      throw new Error('disk missing');
    },
  });
  assert.match(result.steps[0].result, /ERROR: disk missing/);
  assert.equal(result.reply, 'That failed.');
});

test('the step limit stops a model that loops forever', async () => {
  const result = await runMcpAgent({
    system: '',
    history: [{ role: 'user', content: 'go' }],
    tools: [{ id: 'files__read', server: 'files', name: 'read', description: '' }],
    maxSteps: 2,
    chat: async () => '{"tool":"files__read","arguments":{}}',
    callTool: async () => 'ok',
  });
  assert.equal(result.stopped, 'step-limit');
  assert.equal(result.steps.length, 2);
});
