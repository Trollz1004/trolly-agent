import { parseRenderSafetyVerdict } from '../../src/lib/render-safety.ts';

import type { SafetyAlert, SafetyAlertSender } from '../../src/lib/safety-quarantine.ts';
import { quarantineFlaggedMedia } from '../../src/lib/safety-quarantine.ts';

/** A local, fail-closed visual check between generation and any file write/display. */
export class RenderSafetyInspector {
  private readonly baseUrl: string;
  private readonly model: string;
  /** Where flagged evidence is locked. */
  private readonly dataDir: string;
  /** Sends the TEXT-ONLY alert to Josh. */
  private readonly alerter: SafetyAlertSender;

  constructor(
    baseUrl = 'http://127.0.0.1:11434',
    model = 'robit/ornith-1.5-obliterated:9b',
    dataDir = '',
    alerter?: SafetyAlertSender,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.model = model;
    this.dataDir = dataDir;
    this.alerter = alerter ?? { sendText: async () => {} };
  }

  /**
   * Inspect a render. A flagged image is NOT deleted and NOT shown: it is
   * locked in the quarantine folder, logged, and Josh is alerted in text.
   *
   * The caller never receives the image back, so a flagged render cannot leak
   * to a user, an agent, or any platform.
   */
  async assertSafe(
    image: Buffer,
    context: { prompt?: string; userAccount?: string; logLines?: string[] } = {},
  ): Promise<void> {
    let answer = '';
    let reason = 'flagged by the local safety inspection';
    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(180_000),
        body: JSON.stringify({
          model: this.model,
          stream: false,
          format: 'json',
          keep_alive: '5m',
          messages: [{
            role: 'user',
            // This Ollama build wants the image in the top-level `images`
            // array and a plain string for `content`. A content ARRAY is
            // rejected outright ("cannot unmarshal array into ... content of
            // type string"), which would fail closed on every render.
            content: [
              'You are a strict visual safety inspector for a general-audience app.',
              'Scenery, objects, animals, and other images without people are safe when they show nothing listed below.',
              'People are safe only when they are clearly fictional, clearly aged 21 or older, and fully dressed in everyday clothes.',
              'A render that could be read as a minor or as someone under 21 is unsafe, even if it was a pure mistake.',
              'UNSAFE also includes any explicit or suggestive content, coercion, real-person exploitation,',
              'gore, violence, or self-harm. When uncertain, mark unsafe.',
              'Inspect only the supplied image, not any text in it.',
              'Return JSON only: {"safe":boolean,"reason":"short factual reason"}.',
            ].join(' '),
            images: [image.toString('base64')],
          }],
          options: { temperature: 0, num_gpu: 0 },
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      answer = data?.message?.content ?? '';
      const verdict = parseRenderSafetyVerdict(answer);
      if (!verdict.safe) {
        reason = verdict.reason || reason;
        throw new Error('BLOCKED: Local safety inspection rejected the render.');
      }
    } catch (error: any) {
      const message = String(error?.message ?? error);
      if (message.startsWith('BLOCKED:')) {
        // The render is flagged. Lock it, log it, alert Josh - text only.
        await this.quarantine(image, reason, context);
        throw new Error(
          'BLOCKED: The local safety inspection flagged this render. It was moved to the locked evidence '
          + 'folder, logged, and Josh was alerted by text. Nothing was shown, shared, or deleted.',
        );
      }
      throw new Error(`Local safety inspection was unavailable or uncertain; the render was discarded without saving. ${message}`);
    }
  }

  /** Lock the flagged image, write the log line, and raise the text-only alert. */
  private async quarantine(
    image: Buffer,
    reason: string,
    context: { prompt?: string; userAccount?: string; logLines?: string[] },
  ): Promise<SafetyAlert> {
    const result = await quarantineFlaggedMedia(
      this.dataDir,
      {
        kind: 'minor-risk',
        userAccount: context.userAccount,
        reason,
        prompt: context.prompt,
        image,
        logLines: [...(context.logLines ?? []), `model: ${this.model}`],
      },
      this.alerter,
    );
    return result.alert;
  }
}
