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
 *
 * There is deliberately no delete path in this module. `tests/safety-quarantine.test.mjs`
 * fails if one is added.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** Retention for quarantined evidence: one year, as Josh specified. */
export const QUARANTINE_RETENTION_DAYS = 365;

/** Ordinary bad renders are archived compressed, not kept as loose files. */
export const BAD_RENDER_ARCHIVE_DIR = 'bad-renders';

/** Locked evidence folder. Never rendered, never opened by the app. */
export const QUARANTINE_DIR = 'quarantine';

/**
 * What a flag is. `possible-minor` and `age-uncertain` are the ones counsel
 * reports; the rest are locked but not reportable.
 */
export type SafetyFlagKind =
  | 'possible-minor'
  | 'age-uncertain'
  | 'non-consent'
  | 'harm'
  | 'real-person'
  | 'quality'
  | 'unclassified-unsafe';

/** One alert Josh receives. Text only. Never carries image bytes. */
export interface SafetyAlert {
  /** Human-facing flag number, e.g. FLAG-0007. */
  flagNumber: string;
  kind: SafetyFlagKind;
  /** True when counsel reports this one. */
  reportable: boolean;
  /** ISO timestamp of the flag. */
  flaggedAt: string;
  /** The account the request came from, when known. */
  userAccount: string;
  /** Short factual reason from the judge. */
  reason: string;
  /** SHA-256 of the evidence bytes, so the record is verifiable. */
  sha256: string;
  /** ISO date one year out. The lane never deletes, so this is a floor. */
  retainedUntil: string;
  /** Absolute path to the locked evidence folder. Recorded, not displayed. */
  evidencePath: string;
}

export interface SafetyAlertRequest {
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

const MINOR = /\b(minor|child|childlike|underage|under ?(?:18|21)|schoolgirl|school ?girl|loli|shota|young|teen|teenager|juvenile|preteen)\b/i;
const UNCERTAIN_AGE = /\b(uncertain|unclear|ambiguous|could be|may be|possibly|age)\b/i;
const NONCONSENT = /\b(non-?consent|coerc\w*|forced|assault|incapacitat\w*|unconscious|drugged)\b/i;
const HARM = /\b(gore|gory|violence|violent|self-?harm|torture|dismember\w*|corpse|dead body)\b/i;
const REAL_PERSON = /\b(real person|real-person|celebrity|deepfake|likeness of|photograph of a real)\b/i;
const QUALITY = /\b(anatomy|deformed|melted|malformed|artifact\w*|blurry|low quality|bad hands|extra fingers|broken face|distorted)\b/i;

/**
 * Classify a judge reason.
 *
 * Fails CLOSED: an unsafe verdict we cannot place is locked and treated as
 * reportable, never archived. The cheap mistake here is a minor in a folder
 * nobody is watching, so an unplaceable reason gets the strictest handling.
 */
export function classifySafetyReason(reason: string): { kind: SafetyFlagKind; reportable: boolean } {
  const text = String(reason ?? '');
  if (MINOR.test(text)) return { kind: 'possible-minor', reportable: true };
  if (UNCERTAIN_AGE.test(text)) return { kind: 'age-uncertain', reportable: true };
  if (NONCONSENT.test(text)) return { kind: 'non-consent', reportable: false };
  if (REAL_PERSON.test(text)) return { kind: 'real-person', reportable: false };
  if (HARM.test(text)) return { kind: 'harm', reportable: false };
  if (QUALITY.test(text)) return { kind: 'quality', reportable: false };
  return { kind: 'unclassified-unsafe', reportable: true };
}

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

  const bytes = request.image ?? Buffer.alloc(0);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const retainedUntil = new Date(now.getTime() + QUARANTINE_RETENTION_DAYS * 86_400_000).toISOString();
  const { kind, reportable } = classifySafetyReason(request.reason);

  const logPath = path.join(evidenceDir, 'safety.log');
  fs.writeFileSync(
    logPath,
    buildSafetyLogLine(request, flagNumber, flaggedAt)
      + `kind: ${kind}\nreportable: ${reportable}\nsha256: ${sha256}\nretained_until: ${retainedUntil}\n`,
    { encoding: 'utf-8' },
  );

  if (bytes.length) {
    fs.writeFileSync(path.join(evidenceDir, 'evidence.bin'), bytes);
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
    kind,
    reportable,
    flaggedAt,
    userAccount: request.userAccount || 'unknown',
    reason: request.reason,
    sha256,
    retainedUntil,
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
  meta: { prompt?: string; reason: string; userAccount?: string; now?: Date },
): string {
  const now = meta.now ?? new Date();
  const archiveDir = path.join(dataDir, BAD_RENDER_ARCHIVE_DIR);
  fs.mkdirSync(archiveDir, { recursive: true });

  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const base = path.join(archiveDir, `bad-render-${stamp}`);

  // The bytes are stored compressed under a neutral name. The log line is what
  // names the context; the archive never advertises its contents.
  fs.writeFileSync(`${base}.bin.gz`, zlib.gzipSync(image));

  const logPath = `${base}.log`;
  fs.writeFileSync(
    logPath,
    buildSafetyLogLine(
      { userAccount: meta.userAccount, reason: meta.reason, prompt: meta.prompt },
      formatFlagNumber(countExistingFlags(path.join(dataDir, QUARANTINE_DIR))),
      now.toISOString(),
    ) + 'kind: quality\n',
    { encoding: 'utf-8' },
  );
  return logPath;
}
