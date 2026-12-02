/**
 * Session memory workflow.
 *
 * Three layers, each with a different lifetime:
 *
 *  1. Session notes — what happened this session. Rolled over into a summary
 *     when the session ends.
 *  2. Long-term memory — facts worth keeping across sessions. Deduplicated by
 *     a normalised key so a repeated fact updates instead of piling up.
 *  3. Session graph — nodes and edges linking memories, so a world, a
 *     character, and a turn can be traversed together.
 *
 * The graph is the "graphify" shape: entities as nodes, relationships as
 * edges, both queryable. It is deliberately small and local. It never leaves
 * the machine and never runs a model.
 */

export type MemoryKind = 'fact' | 'event' | 'preference' | 'decision';

export interface MemoryNode {
  id: string;
  kind: MemoryKind;
  /** Normalised key used for deduplication. */
  key: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** How many times this memory has been reinforced. */
  hits: number;
}

export interface MemoryEdge {
  id: string;
  from: string;
  to: string;
  relation: string;
}

export interface SessionNote {
  id: string;
  text: string;
  createdAt: string;
}

export interface SessionGraph {
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  notes: SessionNote[];
  /** Rolling summary of the current session. */
  summary: string;
}

/** Normalise a key so "The Saltworks" and "the saltworks" collapse. */
export function normalizeKey(value: string): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Stable id from a kind and key. */
export function nodeId(kind: MemoryKind, key: string): string {
  let hash = 2166136261;
  const text = `${kind}:${normalizeKey(key)}`;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${kind}-${(hash >>> 0).toString(16)}`;
}

export function emptyGraph(): SessionGraph {
  return { nodes: [], edges: [], notes: [], summary: '' };
}

/**
 * Record a memory. A repeated key reinforces the existing node instead of
 * creating a duplicate.
 */
export function remember(
  graph: SessionGraph,
  input: { kind: MemoryKind; title: string; content: string; tags?: string[]; at?: string },
): SessionGraph {
  const title = String(input.title ?? '').trim();
  if (!title) throw new Error('A memory needs a title.');
  const key = normalizeKey(title);
  const id = nodeId(input.kind, key);
  const at = input.at ?? new Date().toISOString();
  const existing = graph.nodes.find((node) => node.id === id);

  const nodes = existing
    ? graph.nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              content: input.content?.trim() || node.content,
              tags: Array.from(new Set([...node.tags, ...(input.tags ?? [])])),
              updatedAt: at,
              hits: node.hits + 1,
            }
          : node,
      )
    : [
        ...graph.nodes,
        {
          id,
          kind: input.kind,
          key,
          title,
          content: String(input.content ?? '').trim(),
          tags: Array.from(new Set(input.tags ?? [])),
          createdAt: at,
          updatedAt: at,
          hits: 1,
        },
      ];

  return { ...graph, nodes };
}

/** Link two memories. Duplicate edges are ignored. */
export function relate(
  graph: SessionGraph,
  input: { from: string; to: string; relation: string },
): SessionGraph {
  const from = String(input.from ?? '').trim();
  const to = String(input.to ?? '').trim();
  const relation = String(input.relation ?? 'mentions').trim() || 'mentions';
  if (!from || !to) throw new Error('An edge needs both endpoints.');
  if (from === to) throw new Error('An edge cannot point at itself.');
  const id = `${from}--${relation}->${to}`;
  if (graph.edges.some((edge) => edge.id === id)) return graph;
  return { ...graph, edges: [...graph.edges, { id, from, to, relation }] };
}

/** Append a session note. */
export function note(graph: SessionGraph, text: string, at?: string): SessionGraph {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('A session note needs text.');
  return {
    ...graph,
    notes: [
      ...graph.notes,
      { id: `note-${graph.notes.length + 1}-${normalizeKey(clean).slice(0, 24)}`, text: clean, createdAt: at ?? new Date().toISOString() },
    ],
  };
}

/**
 * Fold the session into its summary. The summary keeps the most recent lines
 * so a long session does not grow without bound.
 */
export function summarize(graph: SessionGraph, limit = 12): SessionGraph {
  const recent = graph.notes.slice(-limit).map((entry) => entry.text);
  const summary = recent.join(' / ');
  return { ...graph, summary };
}

/** Everything reachable from a node by following edges. */
export function neighbors(graph: SessionGraph, id: string): MemoryNode[] {
  const linked = graph.edges
    .filter((edge) => edge.from === id || edge.to === id)
    .map((edge) => (edge.from === id ? edge.to : edge.from));
  const seen = new Set<string>([id]);
  const out: MemoryNode[] = [];
  let frontier = [...linked];
  while (frontier.length) {
    const next = frontier.shift() as string;
    if (seen.has(next)) continue;
    seen.add(next);
    const node = graph.nodes.find((item) => item.id === next);
    if (node) out.push(node);
    for (const edge of graph.edges) {
      if (edge.from === next && !seen.has(edge.to)) frontier.push(edge.to);
      if (edge.to === next && !seen.has(edge.from)) frontier.push(edge.from);
    }
  }
  return out;
}

/** Nodes matching a tag or a text search. */
export function search(graph: SessionGraph, query: string): MemoryNode[] {
  const needle = normalizeKey(query);
  if (!needle) return [];
  return graph.nodes.filter((node) =>
    node.tags.some((tag) => normalizeKey(tag).includes(needle))
    || normalizeKey(node.title).includes(needle)
    || normalizeKey(node.content).includes(needle),
  );
}

/**
 * Fold the current session into long-term memory and reset the session layer.
 * Returns the updated graph plus the list of memories that were carried over.
 */
export function endSession(graph: SessionGraph): { graph: SessionGraph; carried: MemoryNode[] } {
  const carried: MemoryNode[] = [];
  let next: SessionGraph = { ...graph, notes: [], summary: '' };
  for (const entry of graph.notes) {
    next = remember(next, {
      kind: 'event',
      title: entry.text.slice(0, 60),
      content: entry.text,
      tags: ['session'],
      at: entry.createdAt,
    });
  }
  for (const node of next.nodes) {
    if (!carried.some((item) => item.id === node.id)) carried.push(node);
  }
  return { graph: next, carried };
}
