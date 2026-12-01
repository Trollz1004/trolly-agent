import { randomUUID } from 'node:crypto';

import { catalogProfileById, defaultAgentProfiles } from '../../src/lib/agency-roster.ts';
import type { HarnessId } from '../../src/lib/harness.ts';
import type {
  JudgeScore,
  OrchestrationRequest,
  OrchestrationResult,
  WorkerRun,
} from '../../src/lib/workflow-types.ts';
import { decideMerge, runGates } from './pipeline.ts';
import { ProviderClient } from './provider.ts';
import { WorkflowGraph } from './workflow-graph.ts';

const DEFAULT_PASS_SCORE = 7;

/**
 * Reads a judge reply. The judge is asked for `SCORE: n`, but models drift, so
 * the first number 0-10 in the reply is the score and anything else is noise.
 * A reply with no number is a failed verdict, never an assumed pass.
 */
export function parseJudgeScore(
  raw: string,
  threshold = DEFAULT_PASS_SCORE,
): { score: number; verdict: 'pass' | 'fail'; reason: string } {
  const text = String(raw ?? '');
  const match = /(\d+(?:\.\d+)?)/.exec(text);
  const score = match ? Math.max(0, Math.min(10, Number(match[1]))) : NaN;
  const reason = text.replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!Number.isFinite(score)) {
    return { score: 0, verdict: 'fail', reason: reason || 'judge reply had no score' };
  }
  return { score, verdict: score >= threshold ? 'pass' : 'fail', reason };
}

/**
 * One task: a lead persona frames the work, smaller lanes produce it, judges
 * score it, then the real gate runs. Nothing here pushes or merges — the merge
 * decision is reported and the caller has to act on it.
 */
export class Orchestrator {
  constructor(
    private readonly provider: ProviderClient,
    private readonly graph: WorkflowGraph,
  ) {}

  async run(request: OrchestrationRequest): Promise<OrchestrationResult> {
    const prompt = String(request?.prompt ?? '').trim();
    if (!prompt) throw new Error('An orchestration needs a task prompt.');
    if (!request.workers?.length) throw new Error('Pick at least one worker lane.');
    if (!request.judges?.length) throw new Error('Pick at least one judge lane.');
    const passScore = request.passScore ?? DEFAULT_PASS_SCORE;

    const lead =
      (request.persona ? catalogProfileById(request.persona) : undefined) ??
      defaultAgentProfiles().find((profile) => profile.division === request.division) ??
      defaultAgentProfiles()[0];

    const session = this.graph.startSession({
      prompt,
      division: request.division,
      persona: lead.id,
    });
    const leadNode = this.graph.addNode(session.id, {
      kind: 'lead',
      label: lead.name,
      data: { division: request.division, systemPromptChars: lead.systemPrompt.length },
    });

    const workers: WorkerRun[] = [];
    const judges: JudgeScore[] = [];

    for (const spec of request.workers) {
      const workerId = randomUUID();
      const node = this.graph.addNode(session.id, {
        kind: 'worker',
        label: `${spec.role} · ${spec.model}`,
        data: { provider: spec.provider, endpoint: spec.endpoint ?? '' },
      });
      this.graph.addEdge(session.id, { from: leadNode.id, to: node.id, label: 'delegates' });

      let output = '';
      let error: string | undefined;
      try {
        output = await this.provider.chat({
          provider: spec.provider as HarnessId,
          endpoint: spec.endpoint,
          model: spec.model,
          messages: [
            {
              role: 'system',
              content: `${lead.systemPrompt}\n\nYou are the ${spec.role} on this task. Produce the smallest correct deliverable for your part only. Never claim tools or results you did not use.`,
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.4,
          maxTokens: 1400,
        });
      } catch (err: any) {
        error = String(err?.message ?? err);
      }
      workers.push({
        id: workerId,
        role: spec.role,
        provider: spec.provider,
        endpoint: spec.endpoint,
        model: spec.model,
        output,
        error,
      });
      if (error) {
        this.graph.addNode(session.id, {
          kind: 'worker',
          label: `${spec.role} failed`,
          data: { error: error.slice(0, 400) },
        });
      }
    }

    for (const judge of request.judges) {
      for (const worker of workers) {
        const node = this.graph.addNode(session.id, {
          kind: 'judge',
          label: `${judge.model} judges ${worker.role}`,
          data: { workerId: worker.id },
        });
        const workerNode = session.nodes.find((item) => item.kind === 'worker' && item.label.includes(worker.model));
        if (workerNode) this.graph.addEdge(session.id, { from: workerNode.id, to: node.id, label: 'judged by' });

        let raw = '';
        let error: string | undefined;
        if (worker.error) {
          error = `worker errored: ${worker.error}`;
        } else {
          try {
            raw = await this.provider.chat({
              provider: judge.provider as HarnessId,
              endpoint: judge.endpoint,
              model: judge.model,
              messages: [
                {
                  role: 'system',
                  content:
                    'You are a strict reviewer. Score the deliverable 0-10 for correctness and completeness against the task. Reply exactly as: SCORE: n — then one sentence of justification. Never award a pass for unverified claims.',
                },
                { role: 'user', content: `TASK:\n${prompt}\n\nDELIVERABLE (${worker.role}):\n${worker.output.slice(0, 6000)}` },
              ],
              temperature: 0.1,
              // Reasoning lanes spend budget before they answer, so leave room.
              maxTokens: 900,
            });
          } catch (err: any) {
            error = String(err?.message ?? err);
          }
        }

        const parsed = error
          ? { score: 0, verdict: 'fail' as const, reason: error.slice(0, 240) }
          : raw.trim()
            ? parseJudgeScore(raw, passScore)
            : { score: 0, verdict: 'fail' as const, reason: 'judge returned no text' };
        judges.push({
          judge: judge.provider,
          model: judge.model,
          score: parsed.score,
          threshold: passScore,
          verdict: parsed.verdict,
          reason: parsed.reason,
          workerId: worker.id,
          error,
        });
      }
    }

    const judgesApproved =
      judges.length > 0 && workers.length > 0 && judges.every((entry) => entry.verdict === 'pass');

    const gate = request.repoDir ? await runGates(request.repoDir) : undefined;
    const gateNode = gate
      ? this.graph.addNode(session.id, {
          kind: 'gate',
          label: gate.all_target_met ? 'tests passed' : 'tests failed',
          data: { ...gate },
        })
      : undefined;

    const decision = gate
      ? decideMerge(gate, judgesApproved)
      : { merge: false, why: 'no repo directory supplied, so the test gate did not run' };

    const mergeNode = this.graph.addNode(session.id, {
      kind: 'merge',
      label: decision.merge ? 'merge approved' : 'merge blocked',
      data: { why: decision.why, pushed: false },
    });
    if (gateNode) this.graph.addEdge(session.id, { from: gateNode.id, to: mergeNode.id, label: 'gates merge' });

    const passed = decision.merge;
    const trace = this.graph.finish(session.id, passed ? 'passed' : 'blocked');

    return {
      sessionId: session.id,
      status: trace.status,
      workers,
      judges,
      gate,
      merge: { merge: decision.merge, why: `${decision.why}. Nothing was pushed or merged.` },
      trace,
    };
  }
}
