import { AGENCY_CATALOG, AGENCY_DIVISION_META } from './agency-catalog.ts';

/**
 * Divisions come from the built-in agency catalog, which is generated from
 * msitarzewski/agency-agents. Healthcare is excluded at generation time, so no
 * clinical division can reach the router.
 */
export const AGENCY_DIVISIONS: string[] = AGENCY_DIVISION_META.filter((division) => !/health/i.test(division.id)).map(
  (division) => division.id,
);

export interface AgentProfile {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  /** Division this persona belongs to. Division-level profiles leave it unset. */
  division?: string;
}

const PERSONA_GUARDRAIL =
  'Stay inside this role, state uncertainty, and never claim tools or results you did not use. Do not execute actions without the user\'s explicit Run approval.';

export function agencyDivisions(names: string[] = [...AGENCY_DIVISIONS]): string[] {
  return names.filter((name) => name && !/health/i.test(name));
}

export function divisionLabel(id: string): string {
  return AGENCY_DIVISION_META.find((division) => division.id === id)?.label ?? id;
}

/** One profile per division: what the 3D floor and the task router use. */
export function defaultAgentProfiles(): AgentProfile[] {
  return agencyDivisions().map((id) => {
    const label = divisionLabel(id);
    return {
      id,
      name: label,
      description: `Focused Trolly profile for ${label.toLowerCase()} work.`,
      systemPrompt: `Act as Trolly's ${label} specialist. Be accurate, stay within this role, state uncertainty, and never claim tools or results you did not use. Do not execute actions without the user's explicit Run approval.`,
      division: id,
    };
  });
}

/** Every persona from the built-in catalog, for browsing and explicit selection. */
export function catalogProfiles(): AgentProfile[] {
  return AGENCY_CATALOG.map((agent) => ({
    id: agent.id,
    name: agent.emoji ? `${agent.emoji} ${agent.name}` : agent.name,
    description: agent.description || agent.vibe,
    systemPrompt: `${agent.prompt}\n\n${PERSONA_GUARDRAIL}`,
    division: agent.division,
  }));
}

export function catalogProfilesByDivision(): { id: string; label: string; color: string; profiles: AgentProfile[] }[] {
  const personas = catalogProfiles();
  return AGENCY_DIVISION_META.filter((division) => !/health/i.test(division.id)).map((division) => ({
    id: division.id,
    label: division.label,
    color: division.color,
    profiles: personas.filter((profile) => profile.division === division.id),
  }));
}

export function catalogProfileById(id: string): AgentProfile | undefined {
  return catalogProfiles().find((profile) => profile.id === id);
}

export function fallbackSpecialist(prompt: string): string {
  const text = String(prompt ?? '').toLowerCase();
  if (/\b(bug|typescript|refactor|compile|unit test)\b/.test(text)) return 'engineering';
  if (/\b(draw|design|logo|wardrobe|clothes)\b/.test(text)) return 'design';
  if (/\b(security|threat|auth)\b/.test(text)) return 'security';
  if (/\b(research|paper|source)\b/.test(text)) return 'research';
  if (/\b(sale|price|shop)\b/.test(text)) return 'sales';
  return 'product';
}
