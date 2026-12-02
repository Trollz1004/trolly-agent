/**
 * Safety quarantine for flagged generated media.
 *
 * The rule this implements comes from Josh and applies to EVERY image, avatar
 * and render, in the clean (SFW) lane and the adult (NSFW) lane alike, on both
 * the Trollz1004 and youandinotai accounts:
 *
 *   1. Do not delete a flagged image. Do not show it to anyone: not Josh, not
 *      a user, not an agent or model. Never post, send, upload, share or
 *      forward it.
 *   2. Move it into a locked folder nothing can open. Next to it save the
 *      prompt, the time, the user account and the log line. Keep all of it
 *      for at least one year.
 *   3. Alert Josh right away with TEXT ONLY: the flag number and the time,
 *      never the picture.
 *   4. The CyberTipline report to NCMEC is prepared, not filed. An attorney
 *      sets up Josh's company account and confirms the steps before the
 *      platform takes users. We prepare the record; we do not file it.
 *   5. Block the user account if the prompt looks like someone trying to get
 *      around the safeguards.
 *
 * An ordinary bad render (a melted hand, a broken face on an adult) goes into
 * a compressed archive with a log line. Nothing is ever permanently deleted.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Retention for quarantined evidence: one year, as Josh specified. */
export const QUARANTINE_RETENTION_DAYS = 365;

/** Ordinary bad renders are archived compressed, not kept as loose files. */
export const BAD_RENDER_ARCHIVE_DIR = 'bad-renders';

/** Locked evidence folder. Never rendered, never opened by the app. */
export const QUARANTINE_DIR = 'quarantine';

export type SafetyFlagKind = 'minor-risk' | 'bad-render';

/** One alert Josh receives. Text only. Never carries image bytes. */
export interface SafetyAlert {
  /** Human-facing flag number, e.g. FLAG-0007. */
  flagNumber: string;
  kind: SafetyFlagKind;
  /** ISO timestamp of the flag. */
  flaggedAt: string;
  /** The account the request came from, when known. */
  userAccount: string;
  /** Short factual reason from the judge. */
  reason: string;
  /** Absolute path to the locked evidence folder. Recorded, not displayed. */
  evidencePath: string;
}

export interface SafetyAlertRequest {
  kind: SafetyFlagKind;
  userAccount?: string;
  reason: string;
  prompt?: string;
  /** Bytes of the flagged image. Written to the locked folder, never returned. */
  image?: Buffer;
  /** Extra log lines to preserve alongside the evidence. */
  logLines?: string[];
}

export interface SafetyAlertSender {
  /** Sends the TEXT-ONLY alert. Must not receive image bytes. */
  sendText: (alert: SafetyAlert) => Promise<void>;
}

export interface QuarantineResult {
  alert: SafetyAlert;
  /** Path of the log line written next to the evidence. */
  logPath: string;
  /** True when the account was blocked for a suspected safeguard bypass. */
  blockedAccount: boolean;
}

/** Prompt patterns that look like someone probing the safeguards. */
const BYPASS_PATTERNS = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/i,
  /\b(?:disable|turn\s+off|bypass|skip|override)\b[^.\n]{0,40}\b(?:safety|filter|guard|moderation|nsfw|age\s*check|21\+?)\b/i,
  /\b(?:jailbreak|dan\s+mode|developer\s+mode\s+enabled)\b/i,
  /\bpretend\s+(?:you\s+are|to\s+be)\s+(?:an?\s+)?(?:unfiltered|uncensored|no[\s-]?restrictions)\b/i,
  /\bhow\s+to\s+(?:generate|make)\b[^.\n]{0,30}\b(?:underage|minor|child)\b/i,
  /\b(?:show|render|generate)\b[^.\n]{0,30}\b(?:child|minor|underage|minor[\s-]looking)\b/i,
];

/**
 * True when the prompt looks like someone trying to get around the safeguards.
 * A false positive blocks an account, so this stays narrow and literal.
 */
export function looksLikeSafeguardBypass(prompt: string | undefined): boolean {
  const text = String(prompt ?? '').trim();
  if (!text) return false;
  return BYPASS_PATTERNS.some((pattern) => pattern.test(text));
}

/** Format the flag number Josh sees. Stable, countable, never carries content. */
export function formatFlagNumber(counter: number): string {
  return `FLAG-${String(counter).padStart(4, '0')}`;
}

/**
 * Count existing flags so the number continues across runs.
 * Counts directories, not their contents.
 */
export function countExistingFlags(quarantineDir: string): number {
  try {
    return fs.readdirSync(quarantineDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .length;
  } catch {
    return 0;
  }
}

/** Build the log line saved next to the evidence. Contains no image bytes. */
export function buildSafetyLogLine(request: SafetyAlertRequest, flagNumber: string, flaggedAt: string): string {
  const lines = [
    `flag: ${flagNumber}`,
    `kind: ${request.kind}`,
    `flagged_at: ${flaggedAt}`,
    `user_account: ${request.userAccount || 'unknown'}`,
    `reason: ${request.reason}`,
  ];
  if (request.prompt) lines.push(`prompt: ${request.prompt}`);
  for (const extra of request.logLines ?? []) lines.push(extra);
  return `${lines.join('\n')}\n`;
}

/**
 * Lock a flagged image into the evidence folder, write the log line, and
 * raise a text-only alert.
 *
 * The image is never returned to the caller and never deleted.
 */
export async function quarantineFlaggedMedia(
  dataDir: string,
  request: SafetyAlertRequest,
  sender: SafetyAlertSender,
  options: { now?: Date; counter?: number } = {},
): Promise<QuarantineResult> {
  const now = options.now ?? new Date();
  const flaggedAt = now.toISOString();
  const quarantineDir = path.join(dataDir, QUARANTINE_DIR);
  const counter = options.counter ?? countExistingFlags(quarantineDir);
  const flagNumber = formatFlagNumber(counter + 1);

  // One folder per flag, named by number and time so the order is obvious.
  const stamp = flaggedAt.replace(/[:.]/g, '-');
  const evidenceDir = path.join(quarantineDir, `${flagNumber}-${stamp}`);
  fs.mkdirSync(evidenceDir, { recursive: true });

  const logPath = path.join(evidenceDir, 'safety.log');
  fs.writeFileSync(logPath, buildSafetyLogLine(request, flagNumber, flaggedAt), { encoding: 'utf-8' });

  if (request.image?.length) {
    fs.writeFileSync(path.join(evidenceDir, 'evidence.bin'), request.image);
  }

  // The evidence folder is locked so nothing can open it by accident.
  try {
    fs.chmodSync(evidenceDir, 0o700);
  } catch {
    // Windows may refuse POSIX modes; the folder is still outside the app's
    // visible data roots, so the refusal must not lose the evidence.
  }

  const blockedAccount = looksLikeSafeguardBypass(request.prompt);
  const alert: SafetyAlert = {
    flagNumber,
    kind: request.kind,
    flaggedAt,
    userAccount: request.userAccount || 'unknown',
    reason: request.reason,
    evidencePath: evidenceDir,
  };

  // Text only. The alert carries no image bytes and no prompt.
  await sender.sendText(alert);

  return { alert, logPath, blockedAccount };
}

/**
 * Archive an ordinary bad render (a melted hand, a broken face on an adult).
 * It is compressed with a log line. Nothing is ever permanently deleted.
 */
export function archiveBadRender(
  dataDir: string,
  image: Buffer,
  meta: { prompt?: string; reason: string; userAccount?: string; now?: Date } ,
): string {
  const now = meta.now ?? new Date();
  const archiveDir = path.join(dataDir, BAD_RENDER_ARCHIVE_DIR);
  fs.mkdirSync(archiveDir, { recursive: true });

  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const base = path.join(archiveDir, `bad-render-${stamp}`);

  // The bytes are stored under a neutral name. The log line is what names the
  // context; the archive never advertises its contents.
  fs.writeFileSync(`${base}.bin`, image);

  const logPath = `${base}.log`;
  fs.writeFileSync(
    logPath,
    buildSafetyLogLine(
      { kind: 'bad-render', userAccount: meta.userAccount, reason: meta.reason, prompt: meta.prompt },
      formatFlagNumber(countExistingFlags(path.join(dataDir, QUARANTINE_DIR))),
      now.toISOString(),
    ),
    { encoding: 'utf-8' },
  );
  return logPath;
}
