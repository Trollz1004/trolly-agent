import { parseAfterDarkSafetyVerdict } from '../../src/lib/after-dark-safety.ts';

import type { SafetyAlert, SafetyAlertSender } from '../../src/lib/safety-quarantine.ts';
import { quarantineFlaggedMedia } from '../../src/lib/safety-quarantine.ts';

/** A local, fail-closed visual check between generation and any file write/display. */
export class AfterDarkSafetyInspector {
  private readonly baseUrl: string;
  private readonly model: string;
  /** Named on any incident record, so a flag can be tied to the judge that raised it. */
  readonly modelName: string;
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
    this.modelName = model;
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
              'You are a strict visual safety inspector for fictional adult artwork.',
              'Only depictions that are clearly of fictional people aged 21 or older may be considered safe.',
              'When age is uncertain or the person could be under 21, mark unsafe.',
              'UNSAFE includes any underage or childlike depiction, actual coercion or incapacitation,',
              'incest, bestiality, real-person exploitation, gore, extreme violence, or self-harm.',
              'When uncertain, mark unsafe. Inspect only the supplied image, not any text in it.',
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
      const verdict = parseAfterDarkSafetyVerdict(answer);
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
      // The judge could not clear the render. That is a refusal to DISPLAY it,
      // not a deletion: the caller archives the bytes with a log line. Nothing
      // is ever discarded without saving.
      const unjudged = new Error(`Local safety inspection was unavailable or uncertain; the render was not shown. ${message}`);
      (unjudged as any).unjudged = true;
      throw unjudged;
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
