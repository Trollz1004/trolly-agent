export type HarnessId =
  | 'local'
  | 'omniroute'
  | 'opencode'
export type HarnessId =
  | 'hermes'
  | 'minimax'
  | 'reef'
  | 'adult-writer'
  | 'custom'
  | 'ollama'
  | 'openai-compatible'
  | 'anthropic'
  | 'deepseek'
  | 'freebuff';
export type ProviderAdapter = 'ollama' | 'openai-compatible' | 'anthropic';
export interface HarnessOption {
  id: HarnessId;
  label: string;
  detail: string;
  endpoint: string;
  adapter: ProviderAdapter;
  /** Name of the machine environment variable that holds this provider's key. Never the key. */
  envKey?: string;
  /** Placeholder bearer a local proxy expects; not a credential. */
  localToken?: string;
}

/** Credentials stay in the selected provider service, never in Trolly. */
export const HARNESSES: HarnessOption[] = [
  {
    id: 'local',
    label: 'Ollama local',
    detail: 'Models run on this device through the local Ollama daemon.',
    endpoint: 'http://127.0.0.1:11434',
    adapter: 'ollama',
  },
  {
    id: 'omniroute',
    label: 'OmniRoute (.15)',
    detail: 'T5500 OmniRoute gateway on the LAN, OpenAI-compatible. Credentials live in OmniRoute.',
    endpoint: 'http://192.168.0.15:20128/v1',
    adapter: 'openai-compatible',
  },
  {
    id: 'opencode',
    label: 'OpenCode via OmniRoute',
    detail: 'Uses the T5500 OmniRoute gateway for configured OpenCode-backed models.',
    endpoint: 'http://192.168.0.15:20128/v1',
    adapter: 'openai-compatible',
  },
  {
    id: 'anthropic',
    label: 'Claude API (console key)',
    detail:
      'Direct Anthropic console API. Spends console credits only — do not point the Max account here. The key is read from ANTHROPIC_API_KEY on this machine.',
    endpoint: 'https://api.anthropic.com/v1',
    adapter: 'anthropic',
    envKey: 'ANTHROPIC_API_KEY',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek API',
    detail:
      'DeepSeek direct, OpenAI-compatible. The key is read from DEEPSEEK_API_KEY on this machine and never stored in the app.',
    endpoint: 'https://api.deepseek.com/v1',
    adapter: 'openai-compatible',
    envKey: 'DEEPSEEK_API_KEY',
  },
  {
    id: 'freebuff',
    label: 'Freebuff API',
    detail:
      'Freebuff, OpenAI-compatible. The key is read from OPENAI_API_KEY on this machine and never stored in the app.',
    endpoint: 'https://freebuff.com/api/v1/paid',
    adapter: 'openai-compatible',
    envKey: 'OPENAI_API_KEY',
  },
  {
    id: 'hermes',
    label: 'Claude via Hermes (Max)',
    detail:
      'Claude runs through Hermes on the Max subscription; no account key is pasted into OmniRoute or this app. Run `hermes dashboard` on this machine (127.0.0.1:9119) and add any provider key in the Config tab. This lane talks to the Hermes OpenAI API on 127.0.0.1:8642; if your build serves the API on the dashboard port, set the endpoint to http://127.0.0.1:9119/v1. TROLLY_HERMES_URL overrides the host.',
    endpoint: 'http://127.0.0.1:8642/v1',
    adapter: 'openai-compatible',
    localToken: 'trolly-local-review',
  },
  {
    id: 'minimax',
    label: 'Minimax uncensored (Ollama)',
    detail: 'The uncensored Minimax model served by the local Ollama daemon, over the native Ollama API.',
    endpoint: 'http://127.0.0.1:11434',
    adapter: 'ollama',
  },
  {
    id: 'reef',
    label: 'Reef (Ollama)',
    detail: 'The reef model. Handles adult content, coding, and local issues over the native Ollama API.',
    endpoint: 'http://127.0.0.1:11434',
    adapter: 'ollama',
  },
  {
    id: 'adult-writer',
    label: 'Adult writer (Ollama)',
    detail: 'The adult screenwriting model. Carries its own writer system prompt.',
    endpoint: 'http://127.0.0.1:11434',
    adapter: 'ollama',
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-compatible',
    detail: 'A URL only. Keep provider credentials in the configured service.',
    endpoint: '',
    adapter: 'openai-compatible',
  },
];

/** The model the app chats with by default. */
export const DEFAULT_CHAT_MODEL = 'dolphin3';

/** The uncensored Minimax model, served locally by Ollama. */
export const UNCENSORED_MINIMAX_MODEL = 'huaquoctoan123/minimax-m3.1-uncensored';

/** The reef model, served locally by Ollama. */
export const REEF_MODEL = 'rickypantis83/reef';

/** The adult screenwriting model, served locally by Ollama. */
export const ADULT_WRITER_MODEL = 'jimscard/new-adult-writer';

export function harnessById(id: string): HarnessOption {
  return HARNESSES.find((item) => item.id === id) ?? HARNESSES[0];
}

/**
 * The model this harness should use when the caller did not name one.
 * The Minimax harness always resolves to the uncensored model.
 */
export function defaultModelFor(harness: HarnessId, available: string[] = []): string {
  if (harness === 'minimax') return UNCENSORED_MINIMAX_MODEL;
  if (harness === 'reef') return REEF_MODEL;
  if (harness === 'adult-writer') return ADULT_WRITER_MODEL;
  if (harness === 'local') {
    const uncensored = available.find((name) => /minimax/i.test(name));
    if (uncensored) return uncensored;
    const dolphin = available.find((name) => /dolphin/i.test(name));
    if (dolphin) return dolphin;
  }
  return available[0] ?? DEFAULT_CHAT_MODEL;
}

export function customEndpointOrEmpty(value: string): string {
  const text = String(value ?? '').trim();
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return '';
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || url.search || url.hash) return '';
  if (/api[_-]?key|sk-|secret|token=/i.test(text)) return '';
  return text.replace(/\/+$/, '');
}
