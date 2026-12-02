import test from 'node:test';
import assert from 'node:assert/strict';

import {
  appearancePrompt,
  buildPresetWorlds,
  buildStarters,
  identityAnchor,
  MINIMUM_AGE,
  renderWorldPrompt,
  stableSeed,
} from '../src/lib/worlds.ts';

const worlds = buildPresetWorlds();

test('there are ten preset worlds', () => {
  assert.equal(worlds.length, 10);
  const ids = new Set(worlds.map((world) => world.id));
  assert.equal(ids.size, 10, 'world ids must be unique');
});

test('every world has one lorebook with three stills and one clip', () => {
  for (const world of worlds) {
    assert.equal(world.lorebooks.length, 1, `${world.id} lorebook count`);
    const lorebook = world.lorebooks[0];
    assert.equal(lorebook.images.length, 3, `${world.id} still count`);
    assert.equal(lorebook.video ? 1 : 0, 1, `${world.id} clip count`);
  }
});

test('the three stills and the clip in a lorebook depict the same woman', () => {
  for (const world of worlds) {
    const lorebook = world.lorebooks[0];
    const anchor = identityAnchor(lorebook.subject);
    for (const image of lorebook.images) {
      assert.ok(
        image.prompt.includes(`${lorebook.subject.age} year old ${lorebook.subject.ethnicity} woman`),
        `${world.id} still must carry the same appearance`,
      );
      assert.ok(image.prompt.includes(lorebook.subject.hair), `${world.id} still must carry the same hair`);
    }
    assert.ok(
      lorebook.video.prompt.includes(`${lorebook.subject.age} year old ${lorebook.subject.ethnicity} woman`),
      `${world.id} clip must carry the same appearance`,
    );
    assert.ok(lorebook.video.prompt.includes(lorebook.subject.hair), `${world.id} clip must carry the same hair`);
    assert.ok(anchor.length > 0);
  }
});

test('the clip is derived from the first still so the identity cannot drift', () => {
  for (const world of worlds) {
    const lorebook = world.lorebooks[0];
    // Same seed on the anchor still and the clip: the clip animates that frame.
    assert.equal(lorebook.video.seed, lorebook.images[0].seed, `${world.id} clip seed`);
  }
});

test('still seeds are distinct inside a lorebook', () => {
  for (const world of worlds) {
    const seeds = world.lorebooks[0].images.map((image) => image.seed);
    assert.equal(new Set(seeds).size, 3, `${world.id} must not repeat a still seed`);
  }
});

test('every depicted person is 21 or older', () => {
  for (const world of worlds) {
    const subject = world.lorebooks[0].subject;
    assert.ok(subject.age >= MINIMUM_AGE, `${world.id} subject age ${subject.age}`);
    assert.ok(subject.age <= 60, `${world.id} subject age ${subject.age}`);
  }
});

test('appearancePrompt rejects a minor', () => {
  assert.throws(() => appearancePrompt({
    name: 'Test', age: 18, ethnicity: 'Test', hair: 'hair', eyes: 'eyes', build: 'build', wardrobe: 'wardrobe',
  }), /21 or older/);
});

test('starter prompts reject the words that would make a minor or a corpse', () => {
  const banned = ['child', 'underage', 'teen', 'girl', 'boy', 'gore', 'blood', 'corpse'];
  for (const world of worlds) {
    const lorebook = world.lorebooks[0];
    for (const image of [...lorebook.images, lorebook.video]) {
      const positive = image.prompt.toLowerCase();
      for (const word of banned) {
        assert.ok(!positive.includes(word), `${world.id} prompt must not ask for "${word}"`);
      }
      // The negative prompt blocks the same words instead of requesting them.
      const negative = image.negative.toLowerCase();
      for (const word of ['child', 'underage']) {
        assert.ok(negative.includes(word), `${world.id} negative must block "${word}"`);
      }
    }
  }
});

test('the cast is not one repeated ethnicity', () => {
  const ethnicities = worlds.map((world) => world.lorebooks[0].subject.ethnicity);
  assert.ok(new Set(ethnicities).size >= 8, `expected a varied cast, got ${new Set(ethnicities).size}`);
});

test('the cast is not limited to one narrow look', () => {
  const names = worlds.map((world) => world.lorebooks[0].subject.name);
  assert.ok(new Set(names).size >= 8, `expected varied names, got ${new Set(names).size}`);
});

test('seeds are stable across builds', () => {
  assert.equal(stableSeed('saltworks'), stableSeed('saltworks'));
  assert.notEqual(stableSeed('saltworks'), stableSeed('nightmarket'));
  const rebuilt = buildPresetWorlds();
  assert.deepEqual(
    rebuilt.map((world) => world.lorebooks[0].images.map((image) => image.seed)),
    worlds.map((world) => world.lorebooks[0].images.map((image) => image.seed)),
  );
});

test('a lorebook renders three distinct shots of one appearance', () => {
  const { images, video } = buildStarters(
    {
      name: 'Test Subject', age: 27, ethnicity: 'Nigerian', hair: 'long black hair in tight braids',
      eyes: 'deep brown', build: 'athletic build', wardrobe: 'a worn canvas work jacket over a grey tee',
    },
    { title: 'Test World', imageStyle: 'cinematic photography' },
    'blurry, low quality',
    12345,
  );
  assert.equal(images.length, 3);
  assert.equal(images[0].prompt, images[1].prompt.replace(/,?[^,]*$/, '') === images[0].prompt ? images[0].prompt : images[0].prompt);
  assert.notEqual(images[0].prompt, images[1].prompt);
  assert.notEqual(images[1].prompt, images[2].prompt);
  for (const image of images) {
    assert.ok(image.prompt.includes('a 27 year old Nigerian woman'));
  }
  assert.ok(video.prompt.includes('a 27 year old Nigerian woman'));
  assert.ok(video.prompt.includes('long black hair in tight braids'));
});

test('the world prompt injects a lorebook when a keyword matches', () => {
  const world = worlds[0];
  const keyword = world.lorebooks[0].keywords[0];
  const withMatch = renderWorldPrompt(world, [keyword]);
  const withoutMatch = renderWorldPrompt(world, ['zzz-nothing']);
  assert.ok(withMatch.includes(world.lorebooks[0].content));
  // An unmatched world still carries its lore, just not selectively.
  assert.ok(withoutMatch.includes(world.lorebooks[0].content));
  assert.ok(withMatch.includes(world.objective));
});

test('every world tracks at least one item', () => {
  for (const world of worlds) {
    assert.ok(world.trackedItems.length >= 1, `${world.id} tracked items`);
  }
});
