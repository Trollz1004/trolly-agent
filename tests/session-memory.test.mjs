import test from 'node:test';
import assert from 'node:assert/strict';

import {
  emptyGraph,
  endSession,
  neighbors,
  nodeId,
  normalizeKey,
  note,
  relate,
  remember,
  search,
  summarize,
} from '../src/lib/session-memory.ts';

test('a repeated memory reinforces instead of duplicating', () => {
  let graph = emptyGraph();
  graph = remember(graph, { kind: 'fact', title: 'The Saltworks', content: 'A drowned salt refinery.' });
  graph = remember(graph, { kind: 'fact', title: 'the saltworks', content: 'A drowned salt refinery, revisited.' });
  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.nodes[0].hits, 2);
  assert.equal(graph.nodes[0].content, 'A drowned salt refinery, revisited.');
});

test('keys normalise so case and punctuation collapse', () => {
  assert.equal(normalizeKey('The Saltworks'), 'the saltworks');
  assert.equal(normalizeKey('The  Salt-Works!'), 'the salt works');
  assert.equal(nodeId('fact', 'Saltworks'), nodeId('fact', 'saltworks'));
});

test('a memory needs a title', () => {
  assert.throws(() => remember(emptyGraph(), { kind: 'fact', title: '  ', content: 'x' }), /title/);
});

test('edges connect two different memories and ignore duplicates', () => {
  let graph = emptyGraph();
  graph = remember(graph, { kind: 'fact', title: 'Ledger', content: 'records salt' });
  graph = remember(graph, { kind: 'character', title: 'Marisol', content: 'keeper' });
  const a = graph.nodes[0].id;
  const b = graph.nodes[1].id;
  graph = relate(graph, { from: a, to: b, relation: 'kept by' });
  graph = relate(graph, { from: a, to: b, relation: 'kept by' });
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].relation, 'kept by');
});

test('an edge cannot point at itself', () => {
  const graph = remember(emptyGraph(), { kind: 'fact', title: 'Ledger', content: 'x' });
  assert.throws(() => relate(graph, { from: graph.nodes[0].id, to: graph.nodes[0].id, relation: 'x' }), /itself/);
});

test('neighbours traverse the whole connected component', () => {
  let graph = emptyGraph();
  graph = remember(graph, { kind: 'fact', title: 'A', content: '' });
  graph = remember(graph, { kind: 'fact', title: 'B', content: '' });
  graph = remember(graph, { kind: 'fact', title: 'C', content: '' });
  const [a, b, c] = graph.nodes.map((node) => node.id);
  graph = relate(graph, { from: a, to: b, relation: 'links' });
  graph = relate(graph, { from: b, to: c, relation: 'links' });
  const found = neighbors(graph, a).map((node) => node.title).sort();
  assert.deepEqual(found, ['B', 'C']);
});

test('search matches a title, a body, or a tag', () => {
  let graph = emptyGraph();
  graph = remember(graph, { kind: 'fact', title: 'Saltworks', content: 'drowned refinery', tags: ['ledger'] });
  graph = remember(graph, { kind: 'fact', title: 'Orrery', content: 'a clockwork model' });
  assert.equal(search(graph, 'saltworks').length, 1);
  assert.equal(search(graph, 'refinery').length, 1);
  assert.equal(search(graph, 'ledger').length, 1);
  assert.equal(search(graph, 'nothing here').length, 0);
});

test('notes accumulate and the summary folds them', () => {
  let graph = emptyGraph();
  graph = note(graph, 'found the brass key');
  graph = note(graph, 'opened the lower gallery');
  assert.equal(graph.notes.length, 2);
  graph = summarize(graph);
  assert.ok(graph.summary.includes('brass key'));
  assert.ok(graph.summary.includes('lower gallery'));
});

test('an empty note is refused', () => {
  assert.throws(() => note(emptyGraph(), '   '), /text/);
});

test('ending a session carries notes into long-term memory and clears the session layer', () => {
  let graph = emptyGraph();
  graph = note(graph, 'the tide keeper signed the page');
  graph = remember(graph, { kind: 'fact', title: 'Saltworks', content: 'a drowned refinery' });
  const before = graph.nodes.length;

  const result = endSession(graph);
  assert.equal(result.graph.notes.length, 0);
  assert.equal(result.graph.summary, '');
  assert.ok(result.graph.nodes.length > before, 'session notes became long-term memories');
  assert.ok(result.carried.length > 0);
});

test('the summary only keeps the most recent notes', () => {
  let graph = emptyGraph();
  for (let index = 0; index < 30; index += 1) graph = note(graph, `line ${index}`);
  graph = summarize(graph, 5);
  assert.ok(graph.summary.includes('line 29'));
  assert.ok(!graph.summary.includes('line 0'));
});
