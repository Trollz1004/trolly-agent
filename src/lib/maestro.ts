/**
 * Maestro contract helpers.
 *
 * Maestro is a director-style media service. Its agent-facing HTTP surface is
 * a four-step handshake, and the routes are all under `/api/v1/agent-access`:
 *
 *   1. POST /api/v1/agent-access/creative-context   build a context
 *   2. POST /api/v1/agent-access/prepare-authored    validate a plan against it
 *   3. POST /api/v1/agent-access/submit-authored      start the render
 *   4. GET  /api/v1/agent-access/jobs/{job_id}        poll it
 *
 * The video path has a Director route too:
 *
 *   POST /api/v1/director/pipeline/start  -> { pipeline_id }
 *
 * These paths are read from Maestro's own source (`launch.py`,
 * `services/agent_access/creative_routes.py`, `services/agent_access/backend.py`).
 * They are kept here as pure functions so they can be tested without a
 * running Maestro.
 */

export const MAESTRO_ROUTES = {
  creativeContext: '/api/v1/agent-access/creative-context',
  prepareAuthored: '/api/v1/agent-access/prepare-authored',
  submitAuthored: '/api/v1/agent-access/submit-authored',
  job: '/api/v1/agent-access/jobs/{job_id}',
  directorStart: '/api/v1/director/pipeline/start',
  directorPipeline: '/api/v1/director/pipelines/{pid}',
} as const;

/** Maestro workflow names, from `services/agent_access/creative_context.py`. */
export type MaestroWorkflow =
  | 'image.generate'
  | 'image.edit'
  | 'video.frames'
  | 'video.references'
  | 'director.story'
  | 'director.music_video';

export interface MaestroJob {
  prompt: string;
  kind: 'image' | 'video';
  model?: string;
  width?: number;
  height?: number;
  steps?: number;
  cfg?: number;
  negative?: string;
  seed?: number;
  durationSeconds?: number;
}

/** The workflow that fits the job. */
export function maestroWorkflow(kind: 'image' | 'video'): MaestroWorkflow {
  return kind === 'video' ? 'video.frames' : 'image.generate';
}

/**
 * The body of a creative-context request. Maestro wants a bounded settings
 * object under `params` and the creative brief as free text.
 */
export function buildCreativeContextBody(job: MaestroJob): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (job.width && job.height) {
    params.width = job.width;
    params.height = job.height;
  }
  if (typeof job.steps === 'number') params.steps = job.steps;
  if (typeof job.cfg === 'number') params.cfg = job.cfg;
  if (typeof job.seed === 'number') params.seed = job.seed;
  if (job.negative) params.negative_prompt = job.negative;
  if (job.durationSeconds) params.duration_seconds = job.durationSeconds;

  const body: Record<string, unknown> = {
    workflow: maestroWorkflow(job.kind),
    brief: job.prompt,
    params,
  };
  if (job.model) body.model_type = job.model;
  return body;
}

/** The authored plan, which must carry the same context id it was built for. */
export function buildAuthoredPlan(job: MaestroJob, contextId: string): Record<string, unknown> {
  return { context_id: contextId, prompt: job.prompt };
}

/** Pull the context id out of a creative-context response. */
export function parseContextId(body: any): string | undefined {
  const id = body?.context_id ?? body?.context?.id ?? body?.id;
  return typeof id === 'string' && id ? id : undefined;
}

/** Pull the prepared id and the prepared settings out of a prepare response. */
export function parsePrepared(
  body: any,
): { preparedId?: string; settings?: Record<string, unknown>; reasons?: string[] } {
  const preparedId = body?.prepared_id ?? body?.prepared?.prepared_id ?? body?.id;
  const settings = body?.prepared?.params ?? body?.params ?? body?.settings;
  const rejected = body?.rejected ?? body?.reasons ?? body?.prepared?.reasons;
  const reasons = Array.isArray(rejected)
    ? rejected.map((row: any) =>
        typeof row === 'string' ? row : String(row?.reason ?? row?.message ?? JSON.stringify(row)),
      )
    : [];
  return {
    preparedId: typeof preparedId === 'string' && preparedId ? preparedId : undefined,
    settings: settings && typeof settings === 'object' ? settings : undefined,
    reasons: reasons.length ? reasons : undefined,
  };
}

/** The job id a submit response hands back. */
export function parseJobId(body: any): string | undefined {
  const id = body?.job_id ?? body?.job?.id ?? body?.id ?? body?.submission_id;
  return typeof id === 'string' && id ? id : undefined;
}

/** Job states that mean the render will not change again. */
const TERMINAL_STATES = new Set([
  'complete',
  'completed',
  'succeeded',
  'success',
  'failed',
  'error',
  'canceled',
  'cancelled',
  'stopped',
  'uncertain',
  'interrupted',
]);

export function isTerminalJobStatus(status: string | undefined): boolean {
  if (!status) return false;
  return TERMINAL_STATES.has(status.toLowerCase());
}

/** The state of a polled job, or undefined when the field is missing. */
export function parseJobStatus(body: any): string | undefined {
  const status = body?.status ?? body?.state ?? body?.job?.status ?? body?.job?.state;
  return typeof status === 'string' ? status.toLowerCase() : undefined;
}

/** Find the finished media in a polled job record. */
export function extractJobMedia(body: any): { url?: string; b64?: string; mime: string } | null {
  const candidates: any[] = [];
  const outputs = body?.outputs ?? body?.job?.outputs ?? body?.assets ?? body?.job?.assets;
  if (Array.isArray(outputs)) candidates.push(...outputs);
  if (outputs && typeof outputs === 'object') candidates.push(outputs);
  candidates.push(body);

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const url =
      candidate.url ?? candidate.uri ?? candidate.path ?? candidate.filename ?? candidate.asset;
    const b64 = candidate.b64 ?? candidate.b64_json ?? candidate.base64;
    if (typeof url === 'string' && url) {
      return { url, b64: typeof b64 === 'string' ? b64 : undefined, mime: mediaMime(candidate) };
    }
    if (typeof b64 === 'string' && b64) {
      return { b64, mime: mediaMime(candidate) };
    }
  }
  return null;
}

function mediaMime(candidate: any): string {
  const declared = candidate?.mime ?? candidate?.mime_type ?? candidate?.content_type;
  if (typeof declared === 'string' && declared) return declared;
  const name = String(candidate?.filename ?? candidate?.name ?? candidate?.url ?? '').toLowerCase();
  if (name.endsWith('.mp4') || name.endsWith('.webm') || name.endsWith('.mov')) return 'video/mp4';
  if (name.endsWith('.wav') || name.endsWith('.mp3')) return 'audio/mpeg';
  return 'image/png';
}
