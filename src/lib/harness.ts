export type HarnessId =
  | 'local'
  | 'omniroute'
  | 'opencode'
  | 'hermes'
  | 'minimax'
  | 'reef'
  | 'adult-writer'
  | 'custom';
export type ProviderAdapter = 'ollama' | 'openai-compatible';

export interface HarnessOption {
  id: HarnessId;
  label: string;
  detail: string;
  endpoint: string;
  adapter: ProviderAdapter;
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
    label: 'OmniRoute',
    detail: 'OpenAI-compatible local gateway. Configure credentials in OmniRoute.',
    endpoint: 'http://127.0.0.1:20128/v1',
    adapter: 'openai-compatible',
  },
  {
    id: 'opencode',
    label: 'OpenCode via OmniRoute',
    detail: 'Uses your local OmniRoute gateway for configured OpenCode-backed models.',
    endpoint: 'http://127.0.0.1:20128/v1',
    adapter: 'openai-compatible',
  },
  {
    id: 'hermes',
    label: 'Hermes local proxy',
    detail: 'Uses the configured local Hermes OpenAI-compatible proxy.',
    endpoint: 'http://127.0.0.1:8645/v1',
    adapter: 'openai-compatible',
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
