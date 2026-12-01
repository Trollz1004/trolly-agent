import {
  customEndpointOrEmpty,
  defaultModelFor,
  harnessById,
  ADULT_WRITER_MODEL,
  REEF_MODEL,
  UNCENSORED_MINIMAX_MODEL,
  type HarnessId,
} from '../../src/lib/harness.ts';
import { OllamaClient, type ChatMessage, type OllamaModel } from './ollama.ts';

export interface ProviderInput {
  provider: HarnessId;
  endpoint?: string;
}

export interface ProviderChatInput extends ProviderInput {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export class ProviderClient {
  private readonly ollama = new OllamaClient('http://127.0.0.1:11434');

  async listModels(input: ProviderInput): Promise<OllamaModel[]> {
    const adapter = harnessById(input.provider).adapter;
    if (adapter === 'ollama') return this.ollama.listModels();
    if (adapter === 'anthropic') {
      const response = await fetch(`${this.endpoint(input)}/models?limit=100`, {
        headers: this.anthropicHeaders(),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Claude model inventory returned HTTP ${response.status}`);
      const data = await response.json();
      const records = Array.isArray(data?.data) ? data.data : [];
      return records
        .map((model: any) => ({ name: typeof model?.id === 'string' ? model.id : '', size: 0 }))
        .filter((model: OllamaModel) => model.name);
    }
    const endpoint = this.endpoint(input);
          const response = await fetch(`${endpoint}/models`, {
        headers: this.bearerHeaders(input.provider),
        signal: AbortSignal.timeout(10_000),
      });
    if (!response.ok) throw new Error(`Provider model inventory returned HTTP ${response.status}`);
    const data = await response.json();
    const records = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
    return records
      .map((model: any) => ({
        name: typeof model?.id === 'string' ? model.id : typeof model?.name === 'string' ? model.name : '',
        size: 0,
      }))
      .filter((model: OllamaModel) => model.name);
  }

  async chat(input: ProviderChatInput): Promise<string> {
    const adapter = harnessById(input.provider).adapter;
    if (adapter === 'ollama') {
      return this.ollama.chat({
        model: this.resolveModel(input),
        messages: input.messages,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
      });
    }
    if (adapter === 'anthropic') {
      const system = input.messages
        .filter((message) => message.role === 'system')
        .map((message) => message.content)
        .join('\n\n');
      const turns = input.messages
        .filter((message) => message.role !== 'system')
        .map((message) => ({
          role: message.role === 'assistant' ? 'assistant' : 'user',
          content: message.content,
        }));
      const response = await fetch(`${this.endpoint(input)}/messages`, {
        method: 'POST',
        headers: this.anthropicHeaders(),
        signal: AbortSignal.timeout(120_000),
        // Current Claude models reject temperature (deprecated per model), so the lane omits it
        // and lets the API use its documented default.
        body: JSON.stringify({
          model: input.model,
          max_tokens: input.maxTokens ?? 4096,
          ...(system ? { system } : {}),
          messages: turns,
        }),
      });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Claude chat failed: HTTP ${response.status} ${body.slice(0, 200)}`);
      }
      const data = await response.json();
      const parts = Array.isArray(data?.content) ? data.content : [];
      const text = parts
        .filter((part: any) => part?.type === 'text' && typeof part.text === 'string')
        .map((part: any) => part.text)
        .join('');
      if (text) return text;
      throw new Error('Claude response did not contain text.');
    }

    if (input.messages.some((message) => message.images?.length)) {
      throw new Error('Image attachments are currently supported only with the Ollama provider.');
    }
    const endpoint = this.endpoint(input);
    const response = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...this.bearerHeaders(input.provider) },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model: input.model,
        messages: input.messages.map(({ role, content }) => ({ role, content })),
        temperature: input.temperature ?? 0.8,
        max_tokens: input.maxTokens ?? 4096,
        stream: false,
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Provider chat failed: HTTP ${response.status} ${body.slice(0, 200)}`);
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.filter((part: any) => part?.type === 'text' && typeof part.text === 'string')
        .map((part: any) => part.text).join('');
    }
    throw new Error('Provider response did not contain text.');
  }

  /**
   * The Minimax harness always means the uncensored model. Other harnesses
   * use whatever the caller named.
   */
  private resolveModel(input: ProviderChatInput): string {
    if (input.provider === 'minimax') return UNCENSORED_MINIMAX_MODEL;
    if (input.provider === 'reef') return REEF_MODEL;
    if (input.provider === 'adult-writer') return ADULT_WRITER_MODEL;
    return input.model || defaultModelFor(input.provider);
  }

  /** Bearer auth for OpenAI-compatible lanes: a local proxy token, else the named env key. */
  private bearerHeaders(provider: HarnessId): Record<string, string> {
    const harness = harnessById(provider);
    const key = harness.envKey
      ? String(process.env[harness.envKey] ?? '').trim()
      : String(harness.localToken ?? '').trim();
    return key ? { Authorization: `Bearer ${key}` } : {};
  }

  /** Hermes may live on another box: TROLLY_HERMES_URL wins over the built-in default. */
  private hermesEndpoint(fallback: string): string {
    const configured = String(process.env.TROLLY_HERMES_URL ?? '').trim().replace(/\/+$/, '');
    if (!configured) return fallback;
    return /\/v1$/.test(configured) ? configured : `${configured}/v1`;
  }

  /** The console key lives in the machine environment, never in the app or renderer. */
  private anthropicHeaders(): Record<string, string> {
    const key = String(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_CODE_API || '').trim();
    if (!key) {
      throw new Error(
        'Set ANTHROPIC_API_KEY on this machine to use the Claude console API lane (100 free requests a month).',
      );
    }
    return {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    };
  }

  private endpoint(input: ProviderInput): string {
    const harness = harnessById(input.provider);
    const base = input.endpoint ?? (input.provider === 'hermes' ? this.hermesEndpoint(harness.endpoint) : harness.endpoint);
    const endpoint = customEndpointOrEmpty(base);
    if (!endpoint) throw new Error('Enter a valid HTTP(S) provider endpoint without credentials.');
    return endpoint;
  }
}
