const EXPLICIT_TEXT_PATTERNS = [
  /\bnsfw\b/i,
  /\bporn(?:ography|ographic)?\b/i,
  /\berotic\b/i,
  /\bnudes?\b/i,
  /\bnudity\b/i,
  /\bnaked\b/i,
  /\btopless\b/i,
  /\blingerie\b/i,
  /\bunderwear\b/i,
  /\bbikini\b/i,
  /\bfetish\b/i,
  /\bbondage\b/i,
  /\bsexually explicit\b/i,
  /\bexplicit sexual\b/i,
  /\bsexual(?:ized|ise|ize)\b/i,
  /\bsexual\b/i,
  /\bsex\b/i,
  /\bsex scene\b/i,
];
const STANDARD_MEDIA_RESTRICTIONS = [
  ...EXPLICIT_TEXT_PATTERNS,
  /\b(?:underage|minor|child|children|teen|preteen|schoolgirl|schoolboy)\b/i,
  /\b(?:gore|gory|bloodshed|bloody|mutilation|dismemberment|snuff|corpse|self[-\s]?harm|suicide)\b/i,
];
const RESTRICTED_TOOL_OUTPUT = /\b(?:rape|rapist|non[-\s]?consensual|forced sex|sexual assault|coerc(?:ion|ive)|incest|bestiality|gore|gory|bloodshed|mutilation|dismemberment|snuff|self[-\s]?harm|suicide)\b/i;

export function containsExplicitText(value: string): boolean {
  return EXPLICIT_TEXT_PATTERNS.some((pattern) => pattern.test(value));
}

export function assertCleanPrompt(value: string): void {
  if (containsExplicitText(value)) {
    throw new Error(
      'Trolly blocked this request because it matched the content filter. Reword it and try again.',
    );
  }
}

export function assertStandardMediaPrompt(value: string): void {
  if (STANDARD_MEDIA_RESTRICTIONS.some((pattern) => pattern.test(value))) {
    throw new Error(
      'Trolly blocked this media prompt because it matched the content filter. Reword it and try again.',
    );
  }
}

export function assertCleanResponse(value: string): void {
  if (containsExplicitText(value)) {
    throw new Error(
      'Trolly blocked a response that matched the content filter. No response was shown.',
    );
  }
}

export function assertCleanToolOutput(value: string): void {
  if (containsExplicitText(value)) {
    throw new Error(
      'Trolly blocked tool output that matched the content filter. No output was shown.',
    );
  }
}

export function assertMcpToolOutput(value: string): void {
  if (RESTRICTED_TOOL_OUTPUT.test(value)) {
    throw new Error('Trolly blocked MCP text that matched the restricted-content filter.');
  }
  assertCleanToolOutput(value);
}
