import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads KEY=VALUE lines from .env files into process.env.
 * Nothing is written back to disk and values are never logged or returned,
 * so provider keys stay in the machine environment instead of app state.
 */
export function loadEnvFiles(candidates: string[]): string[] {
  const loaded: string[] = [];
  for (const candidate of candidates) {
    const file = path.resolve(candidate);
    let text: string;
    try {
      if (!fs.existsSync(file)) continue;
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    let touched = false;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const name = match[1];
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      // An already-set variable (shell, launch script, CI) always wins.
      if (process.env[name] !== undefined && process.env[name] !== '') continue;
      process.env[name] = value;
      touched = true;
    }
    if (touched) loaded.push(file);
  }
  return loaded;
}

/** Where this machine keeps operator keys, without hardcoding a drive per task. */
export function providerEnvCandidates(appRoot: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const candidates: string[] = [];
  if (env.TROLLY_ENV_FILE) candidates.push(env.TROLLY_ENV_FILE);
  candidates.push(
    path.join(appRoot, '.env'),
    path.join(appRoot, '.env.local'),
    path.join(appRoot, '.env.txt'),
  );
  const studioDir = env.TROLLY_STUDIO_ENV_DIR || 'C:/STUDIO-4070TI/trolly-agent';
  candidates.push(
    path.join(studioDir, '.env'),
    path.join(studioDir, '.env.local'),
    // The operator keeps the Claude console key in this notes-style file on this machine.
    path.join(studioDir, '.env.txt'),
  );
  return candidates;
}
