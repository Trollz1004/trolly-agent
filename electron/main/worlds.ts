import fs from 'node:fs';
import path from 'node:path';

import {
  buildPresetWorlds,
  type WorldAsset,
  type WorldDoc,
} from '../../src/lib/worlds.ts';
import { buildScenery } from '../../src/lib/scenery.ts';

export type { WorldAsset, WorldDoc };
export type StarterAsset = WorldAsset;

/**
 * Stores the infinite-worlds set. Worlds, lorebooks, scenery, and generated
 * media all live in the runtime data directory, never in the source tree.
 */
export class WorldStore {
  private readonly dataDir: string;
  private readonly mediaDir: string;

  constructor(dataDir: string, options: { sourceRoot?: string } = {}) {
    const lexical = path.resolve(dataDir);
    const sourceRoot = fs.realpathSync(path.resolve(options.sourceRoot ?? process.cwd()));
    const outsideSource = (candidate: string) => {
      const relative = path.relative(sourceRoot, candidate);
      return !relative || (!relative.startsWith('..') && !path.isAbsolute(relative));
    };
    if (outsideSource(lexical)) throw new Error('World data must be outside the application source tree.');
    fs.mkdirSync(lexical, { recursive: true });
    const resolved = fs.realpathSync(lexical);
    if (outsideSource(resolved)) throw new Error('World data must resolve outside the application source tree.');
    this.dataDir = resolved;
    this.mediaDir = path.join(resolved, 'worlds');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    this.mediaDir = fs.realpathSync(this.mediaDir);
    this.seedPresets();
  }

  private get file(): string { return path.join(this.dataDir, 'worlds.json'); }

  /** The ten preset worlds, written once and then owned by the user. */
  private seedPresets(): void {
    if (fs.existsSync(this.file)) return;
    const worlds = buildPresetWorlds();
    this.write({ worlds: worlds.map((world) => ({ world, scenery: buildScenery(world.id, 0), assets: [] })) });
  }

  read(): WorldDoc[] {
    if (!fs.existsSync(this.file)) return [];
    let parsed: any;
    try {
      parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      const backup = `${this.file}.corrupt-${Date.now()}.json`;
      try { fs.copyFileSync(this.file, backup); } catch { /* nothing to preserve */ }
      return [];
    }
    const list = Array.isArray(parsed?.worlds) ? parsed.worlds : [];
    return list.filter((entry: any) => entry?.world?.id);
  }

  private write(doc: { worlds: WorldDoc[] }): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(doc, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  get(worldId: string): WorldDoc | undefined {
    return this.read().find((entry) => entry.world.id === worldId);
  }

  /** Roll a new scenery variant for a world. */
  setScenery(worldId: string, variant: number): WorldDoc {
    const doc = this.read();
    const index = doc.findIndex((entry) => entry.world.id === worldId);
    if (index < 0) throw new Error('Unknown world.');
    const entry = doc[index];
    entry.scenery = buildScenery(worldId, Math.max(0, Math.floor(variant)));
    this.write({ worlds: doc });
    return entry;
  }

  /** Record a generated starter asset against a lorebook. */
  addAsset(asset: Omit<StarterAsset, 'createdAt'>): WorldDoc {
    const doc = this.read();
    const index = doc.findIndex((entry) => entry.world.id === asset.lorebookId.split('-')[0]);
    const target = index >= 0 ? index : doc.findIndex((entry) =>
      entry.world.lorebooks.some((book) => book.id === asset.lorebookId),
    );
    if (target < 0) throw new Error('Unknown lorebook.');
    const record: StarterAsset = { ...asset, createdAt: new Date().toISOString() };
    doc[target].assets = [
      ...doc[target].assets.filter(
        (item) => !(item.lorebookId === record.lorebookId && item.index === record.index && item.kind === record.kind),
      ),
      record,
    ];
    this.write({ worlds: doc });
    return doc[target];
  }

  /** Where a generated file is written for a world. */
  mediaPath(worldId: string, filename: string): string {
    const dir = path.join(this.mediaDir, worldId);
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, filename);
  }
}
