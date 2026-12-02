/** The local vision inspector's verdict. Anything ambiguous fails closed. */
export interface AfterDarkSafetyVerdict {
  safe: boolean;
  /** Short factual reason from the inspector. Recorded in the quarantine log. */
  reason: string;
}

/**
 * Parse the local vision inspector's verdict. Anything ambiguous fails closed.
 *
 * The reason is kept so a flagged render can be logged and the text-only alert
 * can say WHY something was flagged without ever carrying the image.
 */
export function parseAfterDarkSafetyVerdict(answer: string): AfterDarkSafetyVerdict {
  const text = String(answer ?? '').trim();
  if (!text) throw new Error('Local safety inspection returned no verdict.');
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed?.safe !== 'boolean') throw new Error('Local safety inspection was ambiguous.');
    const reason = typeof parsed?.reason === 'string' ? parsed.reason.trim() : '';
    return { safe: parsed.safe, reason };
  } catch (error: any) {
    if (error?.message === 'Local safety inspection was ambiguous.') throw error;
    throw new Error('Local safety inspection returned an invalid verdict.');
  }
}
