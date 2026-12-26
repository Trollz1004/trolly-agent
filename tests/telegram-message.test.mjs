import test from 'node:test';
import assert from 'node:assert/strict';

import { acceptTelegramText } from '../src/lib/telegram-message.ts';

test('Telegram text stays local and always passes the content filter', () => {
  const message = acceptTelegramText({ text: 'Check the studio lights.', chatId: 42 });
  assert.deepEqual(message, { text: 'Check the studio lights.', chatId: 42 });
  assert.throws(() => acceptTelegramText({ text: 'NSFW', chatId: 42 }), /Trolly blocked/);
});

test('a Telegram token is never carried along', () => {
  const message = acceptTelegramText({ text: 'Hello.', chatId: 7, token: 'placeholder' });
  assert.equal('token' in message, false);
});
