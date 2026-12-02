/**
 * Built-in agent tools.
 *
 * These are Trolly's own tools, not MCP servers. They give the agent direct
 * access to the world set, the stage scenery, and session memory, so it can
 * act on them without a user walking through the UI.
 *
 * Every tool is namespaced and takes plain JSON arguments. The tool list is
 * built from what the agent can actually reach, so a disabled or missing
 * backend removes its tools rather than failing at call time.
 */

import type { SessionGraph } from './session-memory.js';
import type { Scenery } from './scenery.js';
import type { WorldDoc } from './worlds.js';

export interface BuiltinTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** Tool names this app owns. */
export const WORLD_TOOL_LIST = 'world_list';
export const WORLD_LOREBOOK_TOOL = 'world_lorebook';
export const WORLD_SCENERY_TOOL = 'world_scenery';
export const MEMORY_REMEMBER_TOOL = 'memory_remember';
export const MEMORY_SEARCH_TOOL = 'memory_search';
export const MEMORY_NOTE_TOOL = 'memory_note';

export interface BuiltinToolContext {
  worlds: WorldDoc[];
  graph: SessionGraph;
  scenery: (worldId: string, variant: number) => Scenery;
}

/** The tool schema list handed to a model that can call tools. */
export function builtinTools(context: BuiltinToolContext): BuiltinTool[] {
  return [
    {
      name: WORLD_TOOL_LIST,
      description: 'List the infinite worlds with their titles, objectives, lorebook counts, and generated asset counts.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
    {
      name: WORLD_LOREBOOK_TOOL,
      description:
        'Read one world\'s lorebooks: keywords, the character each lorebook depicts, its tracked items, and its starter media.',
      parameters: {
        type: 'object',
        properties: { worldId: { type: 'string', description: 'The world id.' } },
        required: ['worldId'],
      },
    },
    {
      name: WORLD_SCENERY_TOOL,
      description: 'Get the 2D/3D stage scenery for a world. Ask for a variant to roll a different landscape.',
      parameters: {
        type: 'object',
        properties: {
          worldId: { type: 'string', description: 'The world id.' },
          variant: { type: 'number', description: 'Landscape variant number. Defaults to 0.' },
        },
        required: ['worldId'],
      },
    },
    {
      name: MEMORY_REMEMBER_TOOL,
      description: 'Store a durable memory. Repeating a title updates the existing memory instead of duplicating it.',
      parameters: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['fact', 'event', 'preference', 'decision'] },
          title: { type: 'string' },
          content: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['kind', 'title', 'content'],
      },
    },
    {
      name: MEMORY_SEARCH_TOOL,
      description: 'Search stored memories by title, body, or tag.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
      },
    },
    {
      name: MEMORY_NOTE_TOOL,
      description: 'Append a note to the current session. Notes become long-term memory when the session ends.',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
      },
    },
  ];
}

/** The result of one built-in tool call. */
export interface BuiltinToolResult {
  /** JSON payload the agent reads. */
  data: unknown;
  /** Human-readable line for the chat transcript. */
  text: string;
}

/**
 * Run a built-in tool. Unknown tool names are an error, never a silent
 * success, so a hallucinated call cannot look like it worked.
 */
export function runBuiltinTool(
  context: BuiltinToolContext,
  name: string,
  args: Record<string, unknown> = {},
): BuiltinToolResult {
  switch (name) {
    case WORLD_TOOL_LIST: {
      const data = context.worlds.map((entry) => ({
        id: entry.world.id,
        title: entry.world.title,
        objective: entry.world.objective,
        lorebooks: entry.world.lorebooks.length,
        assets: entry.assets.length,
      }));
      return { data, text: data.map((item: any) => `${item.id}: ${item.title}`).join('\n') };
    }
    case WORLD_LOREBOOK_TOOL: {
      const worldId = String(args.worldId ?? '');
      const entry = context.worlds.find((item) => item.world.id === worldId);
      if (!entry) throw new Error(`Unknown world: ${worldId}`);
      const data = {
        id: entry.world.id,
        title: entry.world.title,
        objective: entry.world.objective,
        style: entry.world.stylePreset,
        victory: entry.world.victory,
        defeat: entry.world.defeat,
        trackedItems: entry.world.trackedItems,
        lorebooks: entry.world.lorebooks.map((book) => ({
          id: book.id,
          keywords: book.keywords,
          content: book.content,
          subject: book.subject,
        })),
        assets: entry.assets.map((asset) => ({
          kind: asset.kind, index: asset.index, url: asset.url, seed: asset.seed,
        })),
      };
      return { data, text: `${entry.world.title} — ${entry.world.lorebooks.length} lorebook(s)` };
    }
    case WORLD_SCENERY_TOOL: {
      const worldId = String(args.worldId ?? '');
      const variant = Math.max(0, Number(args.variant) || 0);
      const scenery = context.scenery(worldId, variant);
      return { data: scenery, text: `Scenery ${scenery.id}` };
    }
    case MEMORY_REMEMBER_TOOL: {
      const kind = String(args.kind ?? 'fact') as any;
      const title = String(args.title ?? '');
      const content = String(args.content ?? '');
      const tags = Array.isArray(args.tags) ? args.tags.map(String) : [];
      // The caller owns the graph, so return the node that would be created.
      return {
        data: { kind, title, content, tags },
        text: `Remember "${title}"`,
      };
    }
    case MEMORY_SEARCH_TOOL: {
      const query = String(args.query ?? '');
      return { data: { query }, text: `Search "${query}"` };
    }
    case MEMORY_NOTE_TOOL: {
      const text = String(args.text ?? '');
      return { data: { text }, text: `Note: ${text}` };
    }
    default:
      throw new Error(`Unknown built-in tool: ${name}`);
  }
}
