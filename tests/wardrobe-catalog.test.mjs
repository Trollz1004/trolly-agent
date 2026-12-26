import test from 'node:test';
import assert from 'node:assert/strict';

import { WARDROBE_CATALOG, WARDROBE_SHOP_URL } from '../src/lib/wardrobe-catalog.ts';

test('the closet is a small everyday set', () => {
  assert.ok(WARDROBE_CATALOG.length >= 6 && WARDROBE_CATALOG.length <= 12);
  assert.ok(WARDROBE_CATALOG.some((item) => item.name === 'Cyan turtleneck' && item.category === 'top'));
  assert.ok(WARDROBE_CATALOG.every((item) => ['hat', 'top', 'dress', 'shoes'].includes(item.category)));
});

test('shop links are the public booth search and carry no affiliate code', () => {
  for (const item of WARDROBE_CATALOG) {
    assert.equal(item.shopUrl, WARDROBE_SHOP_URL);
    assert.equal(item.shopUrl.includes('aff') || item.shopUrl.includes('tag='), false);
    assert.match(item.shopUrl, /^https:\/\/booth\.pm\//);
  }
});
