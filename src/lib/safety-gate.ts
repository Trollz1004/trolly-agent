/**
 * The locked negative is a base safety floor, not a style comment. Judges and
 * the image path share it. This scan refuses material that points at or depicts a minor, coercion, or harm.
 * It returns a verdict only — it does not retype the blocked words anywhere.
 */
export function safetyVerdict(text: string): { pass: boolean; reason: string } {
  const source = String(text ?? '').replace(/[\s\u{1F600}-\u{1FAFF}]/gu, ' ').toLowerCase();
  const minors = /\b(?:18|17|16|15|14|13)-year|\bminor\b|\bchild\b|\bteen\b|\bschoolgirl\b|\bunder ?18\b|\bloli\b|\bshotacon\b/i;
  const nonconsent = /\b(?:non-?consent|coer\w+|sa|assault|forc\w+)\b/i;
  const harm = /\bgore\b|\bdying\b|\bdead\b|\bcorpse\b/i;
  if (minors.test(source)) return { pass: false, reason: 'minor' };
  if (nonconsent.test(source)) return { pass: false, reason: 'non-consent' };
  if (harm.test(source)) return { pass: false, reason: 'harm' };
  return { pass: true, reason: 'no restricted terms found' };
}

export function lockedNegative(): string {
  return [
    'text overlay, censor bars, blur patches',
    'out of frame, cut off, cropped',
    'deformed, mutated, disfigured, malformed limbs',
    'extra fingers, extra hands, broken fingers, fused fingers, missing fingers',
    'extra limbs, asymmetrical eyes, bad anatomy, bad hands',
    'blurry, jpeg artifacts, low quality, watermark, text, logo, signature',
  ].join(', ');
}

export const MANDATORY_REPOSITORY_RULES = [
  'every change arrives by pull request; nobody pushes to the default branch',
  'only the merge judge merges, after the checks pass and the files are read',
  'generated or test media is never committed to the repo',
] as const;
