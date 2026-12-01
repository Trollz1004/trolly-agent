import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import type {
  WorkflowEdge,
  WorkflowNode,
  WorkflowSessionRecord,
  WorkflowStatus,
} from '../../src/lib/workflow-types.ts';

/**
 * Workflow graph and session memory.
 *
 * A plain JSON graph in the app's data directory: sessions as roots, then lead,
 * worker, judge, gate and merge nodes linked by labelled edges. No server, no
 * database engine, readable by hand — the same rule the rest of the app follows.
 */
export class WorkflowGraph {
  private readonly file: string;
  private sessions: WorkflowSessionRecord[] = [];

  constructor(dataDir: string) {
    this.file = path.join(dataDir, 'workflow-graph.json');
    this.load();
  }

  private load(): void {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      this.sessions = Array.isArray(parsed?.sessions) ? parsed.sessions : [];
    } catch {
      this.sessions = [];
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temp = `${this.file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify({ sessions: this.sessions }, null, 2));
    fs.renameSync(temp, this.file);
  }

  startSession(input: { prompt: string; division: string; persona?: string }): WorkflowSessionRecord {
    const session: WorkflowSessionRecord = {
      id: randomUUID(),
      prompt: input.prompt,
      startedAt: new Date().toISOString(),
      status: 'running',
      division: input.division,
      persona: input.persona,
      nodes: [],
      edges: [],
    };
    this.sessions.unshift(session);
    this.persist();
    return session;
  }

  addNode(sessionId: string, node: Omit<WorkflowNode, 'id' | 'at'> & { id?: string }): WorkflowNode {
    const session = this.find(sessionId);
    if (!session) throw new Error(`Unknown workflow session ${sessionId}`);
    const created: WorkflowNode = {
      id: node.id ?? randomUUID(),
      kind: node.kind,
      label: node.label,
      at: new Date().toISOString(),
      data: node.data,
    };
    session.nodes.push(created);
    this.persist();
    return created;
  }

  addEdge(sessionId: string, edge: WorkflowEdge): void {
    const session = this.find(sessionId);
    if (!session) throw new Error(`Unknown workflow session ${sessionId}`);
    const known = new Set(session.nodes.map((node) => node.id));
    if (!known.has(edge.from) || !known.has(edge.to)) {
      throw new Error('Both ends of a workflow edge must exist in the session');
    }
    session.edges.push(edge);
    this.persist();
  }

  finish(sessionId: string, status: WorkflowStatus): WorkflowSessionRecord {
    const session = this.find(sessionId);
    if (!session) throw new Error(`Unknown workflow session ${sessionId}`);
    session.status = status;
    session.finishedAt = new Date().toISOString();
    this.persist();
    return session;
  }

  find(sessionId: string): WorkflowSessionRecord | undefined {
    return this.sessions.find((session) => session.id === sessionId);
  }

  /** Newest first, with a bounded payload so the renderer never gets the whole file. */
  list(limit = 25): WorkflowSessionRecord[] {
    return this.sessions.slice(0, Math.max(1, Math.min(limit, 100)));
  }

  /** Every node reachable from a session in edge order — the trace the UI shows. */
  trace(sessionId: string): WorkflowSessionRecord | undefined {
    return this.find(sessionId);
  }

  summary() {
    const counts: Record<string, number> = {};
    for (const session of this.sessions) counts[session.status] = (counts[session.status] ?? 0) + 1;
    return {
      sessions: this.sessions.length,
      nodes: this.sessions.reduce((total, session) => total + session.nodes.length, 0),
      edges: this.sessions.reduce((total, session) => total + session.edges.length, 0),
      byStatus: counts,
    };
  }
}
