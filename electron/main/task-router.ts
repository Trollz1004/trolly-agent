import { assignComfyMcp } from '../../src/lib/comfy-mcp.ts';
import { applyAgencyChoice, applyPandaChoice, chooseLocalSkill, pandaAgencyRequest, pandaRouteRequest } from '../../src/lib/panda-route.ts';
import { AGENCY_DIVISIONS, fallbackSpecialist } from '../../src/lib/agency-roster.ts';
import { routeTaskDeterministic, type TaskRoute } from '../../src/lib/task-router.ts';

/**
 * Task pool for routing: local weights first, then ollama.com cloud models that this
 * daemon is signed in to. Cloud entries carry `cloud: true` so callers can say so.
 */
export function selectTaskModels(
  tags: { models?: any[] },
): { name: string; contextLength?: number; cloud: boolean }[] {
  return (tags?.models ?? [])
    .filter((entry: any) => {
      if (!entry?.name) return false;
      const cloud = Boolean(entry.remote_host || entry.remote_model);
      // Cloud entries are stubs on disk, so only local weights have to look substantial.
      return cloud || (entry.size ?? 0) >= 1_000_000;
    })
    .map((entry: any) => ({
      name: entry.name as string,
      contextLength: entry.details?.context_length,
      cloud: Boolean(entry.remote_host || entry.remote_model),
    }))
    .sort((a, b) => Number(a.cloud) - Number(b.cloud));
}

/** Panda picks the local model. Studio assignment stays in the deterministic map. */
export class JevTaskRouter {
  private readonly baseUrl: string;
  private readonly pandaUrl: string;

  constructor(baseUrl = 'http://127.0.0.1:11434', pandaUrl = 'http://127.0.0.1:48710') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.pandaUrl = pandaUrl.replace(/\/+$/, '');
  }

  private async installedModels(): Promise<{ name: string; contextLength?: number; cloud: boolean }[]> {
    const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Ollama inventory returned HTTP ${response.status}`);
    return selectTaskModels(await response.json());
  }

  async classify(prompt: string): Promise<TaskRoute> {
    const fallback = routeTaskDeterministic(prompt);
    if (!String(prompt ?? '').trim()) return fallback;
    const agency = pandaAgencyRequest(prompt, [...AGENCY_DIVISIONS]);
    const localSkill = chooseLocalSkill(prompt, agency.pool);
    const named = applyAgencyChoice(fallback, { choice: { model_id: localSkill?.id } }, agency.pool);
    named.specialist = named.specialist || fallbackSpecialist(prompt);
    named.reason = `${named.reason} Local skill cards named ${named.specialist}.`;
    try {
      const models = await this.installedModels();
      const request = pandaRouteRequest(prompt, models);
      if (!request.pool.length) throw new Error('No installed local models to route.');
      const response = await fetch(`${this.pandaUrl}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(request),
      });
      if (!response.ok) throw new Error(`Panda returned HTTP ${response.status}`);
      const routed = applyPandaChoice(named, await response.json(), request.pool);
      try {
        const skillResponse = await fetch(`${this.pandaUrl}/route`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify(agency),
        });
        if (!skillResponse.ok) throw new Error(`Panda skill route returned HTTP ${skillResponse.status}`);
        const skilled = applyAgencyChoice(routed, await skillResponse.json(), agency.pool);
        return assignComfyMcp({ ...skilled, specialist: skilled.specialist || fallbackSpecialist(prompt) });
      } catch {
        return assignComfyMcp(routed);
      }
    } catch {
      return assignComfyMcp(named);
    }
  }
}
