import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipRequest, nextClip, takesClips, type Clip } from './clips.ts';
import type { Connection } from './connect.ts';

const discord: Connection = { id: 'd', kind: 'discord', name: 'Discord', values: { url: 'https://discord.com/api/webhooks/1/a' } };
const telegram: Connection = { id: 't', kind: 'telegram', name: 'Telegram', values: { token: '1:a', chat: '-5' } };
const sound: Clip = { name: 'sound-2.m4a', uri: 's', size: 90_000, kind: 'sound' };
const video: Clip = { name: 'video-1.mov', uri: 'v', size: 6_000_000, kind: 'video' };
const list: Clip = { name: 'locations.txt', uri: 'l', size: 10, kind: 'locations' };

test('recordings only go to private places', () => {
  assert.deepEqual((['discord', 'telegram', 'bluesky', 'mastodon', 'slack', 'ntfy', 'hook', 'texts'] as const).map((kind) => takesClips({ ...discord, kind })), [true, true, false, false, false, false, false, false]);
});

test('every clip goes to every account once, sound first', () => {
  const done = new Set<string>();
  const order: string[] = [];
  for (let n = nextClip([discord, telegram], [video, sound, list], done); n; n = nextClip([discord, telegram], [video, sound, list], done)) {
    order.push(n.key);
    done.add(n.key);
  }
  assert.deepEqual(order, ['d/sound-2.m4a', 't/sound-2.m4a', 'd/video-1.mov', 't/video-1.mov']);
});

test('a file too big for Discord still goes to Telegram', () => {
  assert.equal(nextClip([discord, telegram], [{ ...video, size: 30_000_000 }], new Set())?.to.id, 't');
});

test('each service is asked the way it expects', () => {
  const d = clipRequest(discord, video);
  assert.equal(d.fieldName, 'files[0]');
  assert.equal(d.mimeType, 'video/quicktime');
  assert.deepEqual(JSON.parse(d.parameters.payload_json).allowed_mentions, { parse: [] });
  assert.match(clipRequest(telegram, sound).url, /\/bot1:a\/sendAudio$/);
  assert.match(clipRequest(telegram, video).url, /sendDocument$/);
  assert.match(clipRequest(telegram, { ...video, name: 'video-1.mp4' }).url, /sendVideo$/);
  assert.equal(clipRequest(telegram, sound).parameters.chat_id, '-5');
});
