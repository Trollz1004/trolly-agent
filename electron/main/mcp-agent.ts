import type { ChatMessage } from './ollama.ts';

/** One connected MCP tool, under the name the model is allowed to call. */
export interface McpToolRef {
  /** Qualified id, e.g. `files__read`. Unique across servers. */
  id: string;
  server: string;
  name: string;
  description: string;
  schema?: unknown;
}

export interface AgentToolStep {
  id: string;
  server: string;
  name: string;
  args: Record<string, unknown>;
  result: string;
}

export interface AgentRunResult {
  reply: string;
  steps: AgentToolStep[];
  stopped: 'final' | 'step-limit';
}

export interface AgentRunInput {
  system: string;
  history: ChatMessage[];
  tools: McpToolRef[];
  chat: (messages: ChatMessage[]) => Promise<string>;
  callTool: (server: string, name: string, args: Record<string, unknown>) => Promise<string>;
  maxSteps?: number;
  maxResultChars?: number;
}

const MAX_TOOLS = 40;
const MAX_LISTED_DESCRIPTION = 240;
const MAX_SCHEMA_CHARS = 600;

export function qualifyToolName(serverId: string, toolName: string): string {
  return `${serverId.replace(/[^a-zA-Z0-9_]/g, '_')}__${toolName.replace(/[^a-zA-Z0-9_]/g, '_')}`;
}

/**
 * Pull one tool call out of a model reply. Code fences and a little prose are
 * tolerated; a reply without a `tool` key is a normal answer, not a call.
 */
export function parseToolCall(text: string): { id: string; arguments: Record<string, unknown> } | null {
  const value = String(text ?? '').trim();
  if (!value) return null;
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : value).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    const id =
      typeof parsed?.tool === 'string' ? parsed.tool.trim() : typeof parsed?.name === 'string' ? parsed.name.trim() : '';
    if (!id) return null;
    const args = parsed?.arguments;
    return {
      id,
      arguments: args && typeof args === 'object' && !Array.isArray(args) ? (args as Record<string, unknown>) : {},
    };
  } catch {
    return null;
  }
}

export function buildToolPrompt(tools: McpToolRef[]): string {
  const list = tools.slice(0, MAX_TOOLS).map((tool) => {
    const description = tool.description.trim().slice(0, MAX_LISTED_DESCRIPTION) || '(no description)';
    const schema = tool.schema ? JSON.stringify(tool.schema).slice(0, MAX_SCHEMA_CHARS) : '';
    return `- ${tool.id}: ${description}${schema ? ` | schema: ${schema}` : ''}`;
  });
  return [
    'TOOL USE',
    'You can call the MCP tools below on this machine.',
    'To call exactly one tool, reply with ONLY a JSON object and nothing else:',
    '{"tool":"<tool id>","arguments":{}}',
    'No prose, no code fences, no commentary around it.',
    'You may chain calls, one per reply. After a tool runs you receive a TOOL RESULT message.',
    'Rules:',
    '- Never invent a tool result. Trust only TOOL RESULT messages.',
    '- Arguments must be valid JSON for that tool schema.',
    '- Ask the user before anything destructive, expensive, or public.',
    '- When no tool is needed, answer normally and stop.',
    '',
    'Available tools:',
    ...(list.length ? list : ['(none connected)']),
  ].join('\n');
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/** Run the model <-> MCP loop. The caller owns policy checks and tool sandboxing. */
export async function runMcpAgent(input: AgentRunInput): Promise<AgentRunResult> {
  const tools = input.tools.slice(0, MAX_TOOLS);
  const byId = new Map(tools.map((tool) => [tool.id, tool]));
  const maxSteps = clamp(input.maxSteps ?? 6, 1, 12);
  const maxResultChars = clamp(input.maxResultChars ?? 4000, 200, 20_000);
  const messages: ChatMessage[] = [
    { role: 'system', content: `${input.system}\n\n${buildToolPrompt(tools)}` },
    ...input.history,
  ];
  const steps: AgentToolStep[] = [];
  let last = '';

  for (let step = 0; step < maxSteps; step += 1) {
    const reply = await input.chat(messages);
    last = reply;
    const call = byId.size ? parseToolCall(reply) : null;
    if (!call) return { reply, steps, stopped: 'final' };

    const tool = byId.get(call.id);
    if (!tool) {
      messages.push(
        { role: 'assistant', content: reply },
        {
          role: 'user',
          content: `No tool named "${call.id}". Use one of: ${[...byId.keys()].join(', ')}.`,
        },
      );
      continue;
    }

    let result = '';
    try {
      result = String((await input.callTool(tool.server, tool.name, call.arguments)) ?? '');
    } catch (error: any) {
      result = `ERROR: ${String(error?.message ?? error)}`;
    }
    result = result.slice(0, maxResultChars);
    steps.push({ id: call.id, server: tool.server, name: tool.name, args: call.arguments, result });
    messages.push(
      { role: 'assistant', content: reply },
      { role: 'user', content: `TOOL RESULT (${call.id}):\n${result}` },
    );
  }

  return { reply: last, steps, stopped: 'step-limit' };
}
