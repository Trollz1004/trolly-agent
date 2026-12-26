import fs from 'node:fs';
import path from 'node:path';

import { containsExplicitText } from './content-policy.ts';

export interface SoulPreset {
  id: string;
  name: string;
  loraWeights: Record<string, number>;
  avatarModel: string;
  memoryContext: string[];
}

/** Copy known fields only. Memory that matches the content filter is redacted. */
export function parseSoulPreset(raw: SoulPreset): SoulPreset {
  if (!Array.isArray(raw.memoryContext)) {
    throw new Error('This .soul preset has no readable memory, so this build cannot load it.');
  }
  return {
    id: raw.id,
    name: raw.name,
    loraWeights: { ...raw.loraWeights },
    avatarModel: raw.avatarModel,
    memoryContext: raw.memoryContext.map((entry) => (containsExplicitText(entry) ? '[redacted]' : entry)),
  };
}

function resolveSoulPath(dataDir: string, fileName: string): string {
  const root = path.resolve(dataDir);
  const filePath = path.resolve(root, fileName);
  const relative = path.relative(root, filePath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('A .soul preset must stay inside the data directory.');
  }
  return filePath;
}

export function loadSoulPresetFile(dataDir: string, fileName: string): SoulPreset {
  return parseSoulPreset(JSON.parse(fs.readFileSync(resolveSoulPath(dataDir, fileName), 'utf8')) as SoulPreset);
}

export function saveSoulPresetFile(dataDir: string, preset: SoulPreset): void {
  const filePath = resolveSoulPath(dataDir, `${preset.id}.soul`);
  fs.writeFileSync(filePath, JSON.stringify(parseSoulPreset(preset)));
}
