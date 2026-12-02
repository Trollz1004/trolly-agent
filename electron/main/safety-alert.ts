import { spawn } from 'node:child_process';

import type { SafetyAlert, SafetyAlertSender } from '../../src/lib/safety-quarantine.ts';

/**
 * Alert Josh through Hermes' own messaging channel.
 *
 * The alert is TEXT ONLY. The flag number and the time go out. The picture
 * never does, and the prompt never does. Hermes reuses the gateway's
 * platform credentials, so this needs no bot token in the app.
 */
export class HermesSafetyAlerter implements SafetyAlertSender {
  private readonly hermesBin: string;
  private readonly target: string;

  constructor(hermesBin = 'hermes', target = 'telegram') {
    this.hermesBin = hermesBin;
    this.target = target;
  }

  /** The one line Josh reads. No image bytes, no prompt, no paths. */
  static formatAlert(alert: SafetyAlert): string {
    return [
      `SAFETY FLAG ${alert.flagNumber}`,
      `kind: ${alert.kind}`,
      `time: ${alert.flaggedAt}`,
      `account: ${alert.userAccount}`,
      `reason: ${alert.reason}`,
      '',
      'The image was moved to the locked evidence folder and logged. It was not shown, shared, or deleted.',
    ].join('\n');
  }

  async sendText(alert: SafetyAlert): Promise<void> {
    const message = HermesSafetyAlerter.formatAlert(alert);
    await HermesSafetyAlerter.run(this.hermesBin, ['send', '--to', this.target, message]);
  }

  /** Run the Hermes CLI and surface a failure instead of swallowing it. */
  private static run(bin: string, args: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(bin, args, { windowsHide: true });
      let stderr = '';
      child.stderr?.on('data', (chunk) => { stderr += String(chunk); });
      child.on('error', (error) => reject(new Error(`Hermes alert failed to start: ${error.message}`)));
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Hermes alert failed (exit ${code}): ${stderr.slice(0, 300)}`));
      });
    });
  }
}
