/** Shared shapes for the orchestration graph, the judges and the merge gate. */

export type WorkflowNodeKind = 'session' | 'lead' | 'worker' | 'judge' | 'gate' | 'merge';

export interface WorkflowNode {
  id: string;
  kind: WorkflowNodeKind;
  label: string;
  at: string;
  data?: Record<string, unknown>;
}

export interface WorkflowEdge {
  from: string;
  to: string;
  label: string;
}

export type WorkflowStatus = 'running' | 'passed' | 'blocked' | 'failed';

export interface WorkflowSessionRecord {
  id: string;
  prompt: string;
  startedAt: string;
  finishedAt?: string;
  status: WorkflowStatus;
  division: string;
  persona?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface LaneRef {
  provider: string;
  endpoint?: string;
  model: string;
}

export interface WorkerSpec extends LaneRef {
  role: string;
}

export interface WorkerRun extends LaneRef {
  id: string;
  role: string;
  output: string;
  error?: string;
}

export interface JudgeScore {
  judge: string;
  model: string;
  score: number;
  threshold: number;
  verdict: 'pass' | 'fail';
  reason: string;
  workerId?: string;
  error?: string;
}

export interface GateReport {
  unit: { total: number; pass: number; fail: number };
  brand_leak: { pass: boolean; note: string };
  safe_mode: { pass: boolean; note: string };
  all_target_met: boolean;
  gate_basis: string;
}

export interface OrchestrationRequest {
  prompt: string;
  division: string;
  persona?: string;
  workers: WorkerSpec[];
  judges: LaneRef[];
  /** Judge score a worker must reach. Defaults to 7. */
  passScore?: number;
  /** When set, the real test gate runs in this repo directory. */
  repoDir?: string;
}

export interface OrchestrationResult {
  sessionId: string;
  status: WorkflowStatus;
  workers: WorkerRun[];
  judges: JudgeScore[];
  gate?: GateReport;
  merge: { merge: boolean; why: string };
  trace: WorkflowSessionRecord;
}

/** Graph the renderer reads: sessions with their nodes and edges. */
export interface WorkflowGraphSnapshot {
  sessions: WorkflowSessionRecord[];
}
