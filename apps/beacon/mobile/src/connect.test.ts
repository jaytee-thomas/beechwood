import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SERVICES, checkValues, linkSpots, prepare, secretTopic, send, sendHard, type Connection, type Kind, type Message } from './connect.ts';

const place = { latitude: 34.7, longitude: -86.6, accuracyMeters: 10, at: 0 };
const help: Message = { title: 'I need help', words: 'I need help 🆘 https://maps.google.com/?q=34.7,-86.6 now', place, urgent: true };
const good: Record<Kind, Record<string, string>> = {
  texts: { server: 'beacon.vercel.app/', key: 'k'.repeat(24) },
  bluesky: { handle: '@Jay', password: 'abcd-efgh-ijkl-mnop' },
  mastodon: { server: 'https://mastodon.social/@jay', token: 't' },
  discord: { url: 'https://discord.com/api/webhooks/123/abc-DEF' },
  slack: { url: 'https://hooks.slack.com/services/T0/B0/xyz' },
  telegram: { token: `123:${'a'.repeat(35)}` },
  ntfy: { topic: 'beacon-abcdef123456' },
  hook: { url: 'https://maker.ifttt.com/trigger/help/with/key/abc' },
};
type Call = { url: string; body: any; headers: Record<string, string> };
/** A pretend internet that writes down every request. */
function pretend(answer: (url: string, count: number) => [number, unknown] = () => [200, {}]) {
  const calls: Call[] = [];
  const doFetch = (async (url: string, o: RequestInit) => {
    calls.push({ url, body: o.body ? JSON.parse(String(o.body)) : undefined, headers: o.headers as Record<string, string> });
    const [status, body] = answer(url, calls.length);
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, doFetch };
}
const connection = (kind: Kind): Connection => {
  const checked = checkValues(kind, good[kind]);
  assert.ok(checked.ok, kind);
  return { id: '1', kind, name: kind, values: { chat: '-5', ...checked.values } };
};

test('every service sends the words, and the location, to the right address', async () => {
  for (const { kind } of SERVICES.filter((s) => s.kind !== 'texts')) {
    const { calls, doFetch } = pretend((url) => [200, url.includes('createSession') ? { did: 'did:1', accessJwt: 'jwt' } : 'ok']);
    await send(connection(kind), help, doFetch);
    const last = calls.at(-1)!;
    assert.ok(JSON.stringify(last.body).includes('maps.google.com'), kind);
    assert.ok(last.url.startsWith('https://'), kind);
    if (kind === 'bluesky') {
      assert.equal(calls[0].body.identifier, 'jay.bsky.social');
      assert.equal(last.headers.Authorization, 'Bearer jwt');
      assert.equal(last.body.repo, 'did:1');
    }
    if (kind === 'mastodon') assert.equal(last.url, 'https://mastodon.social/api/v1/statuses');
    if (kind === 'telegram') assert.equal(last.body.chat_id, '-5');
    if (kind === 'ntfy') assert.equal(last.body.priority, 5);
    if (kind === 'hook') assert.equal(last.body.latitude, 34.7);
  }
});

test('only a real alert pings a whole channel', async () => {
  const { calls, doFetch } = pretend();
  await send(connection('discord'), { ...help, urgent: false }, doFetch);
  assert.deepEqual(calls[0].body.allowed_mentions.parse, []);
});

test('links are marked by bytes, even after an emoji', () => {
  const [spot] = linkSpots(help.words);
  const raw = new TextEncoder().encode(help.words).slice(spot.index.byteStart, spot.index.byteEnd);
  assert.equal(new TextDecoder().decode(raw), 'https://maps.google.com/?q=34.7,-86.6');
});

test('a weak signal is retried, and a refused password is not', async () => {
  const weak = pretend((_, n) => (n < 3 ? [503, {}] : [200, {}]));
  assert.equal(await sendHard(connection('ntfy'), help, weak.doFetch, [1, 1, 1]), true);
  assert.equal(weak.calls.length, 3);
  const refused = pretend(() => [401, {}]);
  assert.equal(await sendHard(connection('bluesky'), help, refused.doFetch, [1, 1, 1]), false);
  assert.equal(refused.calls.length, 1);
  const noSignal = (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;
  assert.equal(await sendHard(connection('ntfy'), help, noSignal, [1]), false);
});

test('wrong details are refused before saving', () => {
  const bad: [Kind, Record<string, string>][] = [
    ['bluesky', { handle: 'jay', password: 'my real password' }], ['discord', { url: 'https://evil.com/api/webhooks/1/a' }],
    ['slack', { url: 'https://discord.com/x' }], ['telegram', { token: 'abc' }], ['ntfy', { topic: 'help' }],
    ['mastodon', { server: 'x', token: 't' }], ['hook', { url: 'http://example.com/a' }], ['discord', {}], ['texts', { server: 'https://x.vercel.app', key: 'short' }],
  ];
  for (const [kind, values] of bad) assert.equal(checkValues(kind, values).ok, false, kind);
  assert.match(secretTopic(), /^beacon-[a-z0-9]{24}$/);
});

test('telegram finds the group, and says so when there is none', async () => {
  const found = pretend(() => [200, { result: [{ message: { chat: { id: 7, first_name: 'Jay' } } }, { my_chat_member: { chat: { id: -99, title: 'Family' } } }] }]);
  const ready = await prepare('telegram', good.telegram, found.doFetch);
  assert.ok(ready.ok && ready.values.chat === '-99' && ready.name === 'Telegram (Family)');
  assert.equal((await prepare('telegram', good.telegram, pretend(() => [200, { result: [] }]).doFetch)).ok, false);
});
