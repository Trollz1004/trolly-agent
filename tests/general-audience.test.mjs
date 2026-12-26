// The app is general-audience. This fails if a retired mode or its wording returns.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const RETIRED = /after[\s-]?dark|adult[\s_-]?(?:content|mode|block)|setAdult|ageVerified|age[\s-]verif|\bnsfw\b|\bsfw\b|vaultDir|bikini|underwear|lingerie/i;
// These two files must name the terms they block.
const FILTERS = new Set(['src/lib/content-policy.ts', 'src/lib/safety-quarantine.ts']);

function* files(dir) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const relative = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(relative);
    else if (/\.(?:ts|js|cjs|mjs|vue|css|html|json|md|py|sh|ps1)$/.test(entry.name)) yield relative;
  }
}

test('no retired mode, setting, or wording is in the product or its documents', () => {
  const top = fs.readdirSync(root).filter((name) => /\.(?:md|json|html)$/.test(name) && name !== 'package-lock.json');
  const all = [...top, ...['src', 'electron', 'scripts', 'docs'].flatMap((dir) => [...files(dir)])];
  assert.ok(all.length > 50);
  const hits = all.filter((file) => !FILTERS.has(file)
    && (RETIRED.test(file) || RETIRED.test(fs.readFileSync(path.join(root, file), 'utf8'))));
  assert.deepEqual(hits, []);
});
