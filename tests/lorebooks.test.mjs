import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { LOREBOOK_SEEDS } from '../src/lib/lorebook-library.ts';
import { lorebookSystemContext, normalizeLorebook, selectLoreEntries } from '../src/lib/lorebook-types.ts';
import { MindStore } from '../electron/main/mind.ts';

/** Clean-mode vocabulary: the shelf may never ship any of this. */
const NOT_CLEAN = /blood|gore|guts|corpse|nsfw|erotic|explicit|sexual/i;

test('seven built-in lorebooks are complete, clean, and unique', () => {
  assert.equal(LOREBOOK_SEEDS.length, 7);
  const ids = new Set();
  for (const book of LOREBOOK_SEEDS) {
    assert.match(book.id, /^builtin-/);
    assert.equal(ids.has(book.id), false, `${book.id} is duplicated`);
    ids.add(book.id);
    assert.ok(book.title.trim().length > 2, `${book.id} needs a title`);
    assert.ok(book.story.trim().length > 150, `${book.id} needs a real story`);
    assert.ok(book.greeting.trim().length > 80, `${book.id} needs an opening scene`);
    assert.ok(book.banter && book.banter.trim().length > 20, `${book.id} needs a banter line`);
    assert.ok(book.entries.length >= 4, `${book.id} needs at least four world entries`);
    for (const entry of book.entries) {
      assert.ok(entry.keys.length > 0, `${book.id} has an entry without keys`);
      assert.ok(entry.content.trim().length > 30, `${book.id} has a stub entry`);
    }
  }
  assert.doesNotMatch(JSON.stringify(LOREBOOK_SEEDS), NOT_CLEAN);
});

test('an active entry pulls in the entries it mentions, two hops deep', () => {
  const book = {
    id: 'test-recursive',
    title: 'Recursive',
    tagline: 'Test.',
    era: 'Test',
    avatar: '',
    story: 'A test book.',
    greeting: 'Test.',
    banter: 'Test.',
    entries: [
      { keys: ['lantern'], content: 'The lantern hangs above the tide gate.' },
      { keys: ['tide gate'], content: 'The tide gate opens for nobody.' },
      { keys: ['orchard'], content: 'The orchard is far from here.' },
    ],
  };
  const picked = selectLoreEntries(book, 'I raise the lantern');
  assert.ok(picked.some((entry) => entry.keys.includes('lantern')));
  assert.ok(picked.some((entry) => entry.keys.includes('tide gate')), 'mentioned entry should activate');
  assert.equal(picked.some((entry) => entry.keys.includes('orchard')), false);
});

test('activation never exceeds the eight-entry context budget', () => {
  const entries = Array.from({ length: 12 }, (_, index) => ({
    keys: ['lantern'],
    content: `Lantern note ${index} carries enough words to count as real context.`,
  }));
  const book = { ...LOREBOOK_SEEDS[0], avatar: '', entries };
  assert.equal(selectLoreEntries(book, 'raise the lantern').length, 8);
  assert.equal(selectLoreEntries(book, '').length, 8);
});

test('world entries are selected by key and the rules stay clean', () => {
  const book = { ...LOREBOOK_SEEDS[0], avatar: '' };
  const storm = selectLoreEntries(book, 'The stormwall is moving again');
  assert.ok(storm.length >= 1);
  assert.ok(storm.some((entry) => entry.keys.includes('stormwall')));
  assert.ok(storm.length < book.entries.length, 'only matching entries should load');

  const all = selectLoreEntries(book, '');
  assert.equal(all.length, book.entries.length);

  const context = lorebookSystemContext(book, 'the stormwall');
  assert.match(context, /stormwall/i);
  assert.match(context, /BANTER/);
  assert.match(context, /browser history/i);
  assert.match(context, /no blood or gore/i);
  assert.match(context, /tasteful/i);
  assert.ok(context.length <= 7000);
});

test('normalizeLorebook rejects bad avatars and missing titles', () => {
  const base = { title: 'Mine', story: 'A place.', greeting: 'Hello.', entries: [] };
  assert.equal(normalizeLorebook(base).title, 'Mine');
  assert.equal(normalizeLorebook({ ...base, banter: 'Cheeky.' }).banter, 'Cheeky.');
  assert.equal(normalizeLorebook(base).avatarMode, '2d');
  const with3d = normalizeLorebook({ ...base, avatar3d: 'C:/studio/assets/a.vrm', avatarMode: '3d' });
  assert.equal(with3d.avatarMode, '3d');
  assert.match(with3d.avatar3d, /a\.vrm$/);
  assert.throws(() => normalizeLorebook({ ...base, avatar3d: 'file:///C:/x.vrm' }), /studio library/i);
  assert.throws(() => normalizeLorebook({ ...base, avatar3d: '../../escape.vrm' }), /studio library/i);
  assert.throws(() => normalizeLorebook({ ...base, title: '  ' }), /title/i);
  assert.throws(() => normalizeLorebook({ ...base, avatar: 'file:///C:/secret.png' }), /avatar/i);
  assert.throws(() => normalizeLorebook({ ...base, avatar: 'http://example.test/a.png' }), /avatar/i);
  const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  assert.equal(normalizeLorebook({ ...base, avatar: dataUrl }).avatar, dataUrl);
  const oversized = `data:image/png;base64,${'A'.repeat(1_500_001)}`;
  assert.throws(() => normalizeLorebook({ ...base, avatar: oversized }), /avatar/i);
});

test('custom lorebooks persist in mind.json and can be deleted', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'trolly-lore-'));
  try {
    const store = new MindStore(dir);
    const saved = store.saveLorebook({
      title: 'My Own Book',
      tagline: 'A test.',
      era: 'Test',
      avatar: '',
      story: 'A quiet street that rearranges at night.',
      greeting: 'The lamp clicks on.',
      entries: [{ keys: ['lamp'], content: 'The lamp only lights when someone is honest.' }],
    });
    assert.match(saved.id, /^[0-9a-f-]{36}$/);
    const reopened = new MindStore(dir).read().lorebooks;
    assert.equal(reopened.length, 1);
    assert.equal(reopened[0].title, 'My Own Book');
    assert.equal(reopened[0].entries[0].keys[0], 'lamp');

    store.deleteLorebook(saved.id);
    assert.equal(new MindStore(dir).read().lorebooks.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
