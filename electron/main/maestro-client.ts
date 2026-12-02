/**
 * Maestro client.
 *
 * Maestro is a director-style media service: it plans and routes a whole job
 * rather than running one graph. The app hands it the job and reports back
 * what it decided, so the plan stays visible to the user instead of hidden
 * inside the service.
 *
 * The agent-facing flow is a four-step handshake, all under
 * `/api/v1/agent-access`:
 *
 *   creative-context -> prepare-authored -> submit-authored -> jobs/{id}
 *
 * Each step is separate on purpose. Maestro validates an authored plan against
 * the server's own context and can reject it with reasons, and those reasons
 * are exactly what the app should show the user as the plan. When Maestro
 * does not expose that surface, the client falls back to the OpenAI-shaped
 * image route so a plain still still renders.
 *
 * The route paths and body shapes come from Maestro's own source and live in
 * `src/lib/maestro.ts`, where they are unit tested.
 */

import {
  MAESTRO_ROUTES,
  buildAuthoredPlan,
  buildCreativeContextBody,
  extractJobMedia,
  isTerminalJobStatus,
  parseContextId,
  parseJobId,
  parseJobStatus,
  parsePrepared,
  type MaestroJob,
} from '../../src/lib/maestro.ts';

export interface MaestroPlan {
  /** What the service decided to do. */
  summary: string;
  /** The steps it will take, in order. */
  steps: string[];
  /** Model it picked, when it reported one. */
  model?: string;
  /** Why Maestro rejected or adjusted the draft, when it said. */
  reasons?: string[];
}

export interface MaestroJobResult {
  url?: string;
  b64?: string;
  mime: string;
  /** The plan, when the service reported one. */
  plan?: MaestroPlan | null;
  /** Raw response, kept for the transcript. */
  raw?: unknown;
}

export interface MaestroOptions {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  /** How long to wait for a job to finish, in milliseconds. */
  jobTimeoutMs?: number;
}

export class MaestroClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly jobTimeoutMs: number;

  constructor(options: MaestroOptions = {}) {
    this.baseUrl = (options.baseUrl || 'http://127.0.0.1:7860').replace(/\/+$/, '');
    this.apiKey = String(options.apiKey ?? '');
    this.timeoutMs = options.timeoutMs ?? 600_000;
    this.jobTimeoutMs = options.jobTimeoutMs ?? 600_000;
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    return headers;
  }

  private async post(path: string, body: unknown, timeoutMs?: number): Promise<any> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs ?? this.timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    return res.json();
  }

  private async get(path: string, timeoutMs?: number): Promise<any> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(timeoutMs ?? this.timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    return res.json();
  }

  /** True when the service answers on its health route. */
  async online(): Promise<boolean> {
    for (const path of ['/api/health', '/v1/models', '/health', '/api/v1/agent-access/status']) {
      try {
        const res = await fetch(`${this.baseUrl}${path}`, { signal: AbortSignal.timeout(4000) });
        if (res.ok) return true;
      } catch { /* try the next probe */ }
    }
    return false;
  }

  /**
   * Ask Maestro to plan a media job.
   *
   * The plan is the pair (context, prepared plan). Maestro may reject the
   * draft with reasons, and those reasons become the visible plan. Returns
   * null when the service does not expose that surface, so the caller can
   * fall back.
   */
  async plan(job: MaestroJob): Promise<MaestroPlan | null> {
    try {
      const context = await this.post(MAESTRO_ROUTES.creativeContext, buildCreativeContextBody(job), 60_000);
      const contextId = parseContextId(context);
      if (!contextId) return null;

      const prepared = await this.post(
        MAESTRO_ROUTES.prepareAuthored,
        { context_id: contextId, plan: buildAuthoredPlan(job, contextId) },
        60_000,
      );
      const { preparedId, settings, reasons } = parsePrepared(prepared);
      if (!preparedId) return null;

      const steps: string[] = [];
      if (settings?.model_type) steps.push(`model: ${String(settings.model_type)}`);
      if (settings?.width && settings?.height) {
        steps.push(`size: ${String(settings.width)}x${String(settings.height)}`);
      }
      if (typeof settings?.steps === 'number') steps.push(`steps: ${String(settings.steps)}`);
      steps.push(`prepared: ${preparedId}`);

      return {
        summary: reasons?.length
          ? `Maestro adjusted the draft: ${reasons.join('; ')}`
          : 'Maestro planned the job.',
        steps,
        model: settings?.model_type ? String(settings.model_type) : undefined,
        reasons,
      };
    } catch {
      // No agent-access surface, or it refused. The caller falls back.
      return null;
    }
  }

  /**
   * Run a media job through the agent-access handshake and poll it to
   * completion. Returns null when the handshake is not available.
   */
  private async runAuthored(job: MaestroJob, plan: MaestroPlan | null): Promise<MaestroJobResult | null> {
    let contextId: string;
    try {
      const context = await this.post(MAESTRO_ROUTES.creativeContext, buildCreativeContextBody(job), 60_000);
      const parsed = parseContextId(context);
      if (!parsed) return null;
      contextId = parsed;
    } catch {
      return null;
    }

    let preparedId: string;
    try {
      const prepared = await this.post(
        MAESTRO_ROUTES.prepareAuthored,
        { context_id: contextId, plan: buildAuthoredPlan(job, contextId) },
        60_000,
      );
      const parsed = parsePrepared(prepared);
      if (!parsed.preparedId) return null;
      preparedId = parsed.preparedId;
    } catch {
      return null;
    }

    let jobId: string;
    try {
      const submitted = await this.post(MAESTRO_ROUTES.submitAuthored, { prepared_id: preparedId }, 60_000);
      const parsed = parseJobId(submitted);
      if (!parsed) return null;
      jobId = parsed;
    } catch {
      return null;
    }

    const deadline = Date.now() + this.jobTimeoutMs;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      let record: any;
      try {
        record = await this.get(MAESTRO_ROUTES.job.replace('{job_id}', encodeURIComponent(jobId)), 30_000);
      } catch {
        continue;
      }
      const status = parseJobStatus(record);
      const media = extractJobMedia(record);
      if (media && (!status || isTerminalJobStatus(status))) {
        return { ...media, plan, raw: record };
      }
      if (status && isTerminalJobStatus(status)) {
        throw new Error(`Maestro job ${jobId} ended as ${status}.`);
      }
    }
    throw new Error(`Maestro job ${jobId} did not finish in time.`);
  }

  /**
   * Run a media job. Uses the agent-access handshake when Maestro exposes it,
   * otherwise the OpenAI-shaped image route.
   */
  async generate(job: MaestroJob): Promise<MaestroJobResult> {
    const plan = await this.plan(job);

    const authored = await this.runAuthored(job, plan);
    if (authored) return authored;

    const body = await this.post('/v1/images/generations', {
      model: job.model ?? 'auto',
      prompt: job.prompt,
      size: job.width && job.height ? `${job.width}x${job.height}` : '1024x1024',
      ...(job.negative ? { negative_prompt: job.negative } : {}),
    });
    const first = Array.isArray(body?.data) ? body.data[0] : body;
    const url = first?.url ?? body?.url;
    const b64 = first?.b64_json ?? body?.b64_json;
    if (!url && !b64) throw new Error('Maestro returned no image.');
    return {
      url: url ? String(url) : undefined,
      b64: b64 ? String(b64) : undefined,
      mime: 'image/png',
      plan,
      raw: body,
    };
  }
}
