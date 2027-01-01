// Runs the phone's side against the real server code, with only the texting company pretended.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkTexts, fromBeacon, sendAll, spokenWords } from './texter.ts';

const code = '../../server/lib/server.js';
const server = await import(code);
const key = 'test-key-test-key-test-key';
const env = { BEACON_KEY: key, TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 's', TWILIO_FROM: '+18885550100' };
const id = `SM${'b'.repeat(32)}`;
const texting = async (url: string, o: RequestInit) => (o.method === 'GET'
  ? Response.json({ status: 'delivered' })
  : String(o.body).includes('0117') ? Response.json({ code: 21610 }, { status: 400 }) : Response.json({ sid: id }, { status: 201 }));
const toServer = (async (url: string, o: RequestInit) => {
  const request = new Request(url, o);
  return url.endsWith('/api/status') ? server.status(request, env, texting) : server.alert(request, env, texting);
}) as unknown as typeof fetch;
const values = { server: 'https://beacon.test', key };
const message = { people: ['+12565550142', '+12565550117'], emails: [], subject: 'I need help', text: 'Help', spoken: 'Help' };

test('the app and the server agree on who was reached', async () => {
  const answer = await sendAll(values, message, toServer);
  assert.deepEqual(answer?.texts.map((t) => t.ok), [true, false]);
  assert.deepEqual(await checkTexts(values, answer!.texts, toServer), { '+12565550142': 'delivered' });
});

test('a wrong key or no signal gives up, so the normal text can open', async () => {
  assert.equal(await sendAll({ ...values, key: 'wrong' }, message, toServer), null);
  let tries = 0;
  const down = (async () => { tries++; throw new TypeError('offline'); }) as unknown as typeof fetch;
  assert.equal(await sendAll(values, message, down), null);
  assert.equal(tries, 2);
});

test('people can tell who it is from', () => {
  const me = { name: 'Jay', phone: '+12565550142', notes: '' };
  const place = { latitude: 34.7, longitude: -86.6, accuracyMeters: 5, at: 0, address: '1 Main St, Huntsville, AL' };
  assert.match(fromBeacon(me, 'I need help.'), /^Beacon alert for Jay: I need help\./);
  assert.match(spokenWords(place, me), /Jay needs help\. They are near 1 Main St.*Their number is\s+256\s+555 0142/);
  assert.match(spokenWords(null, { name: '', phone: '', notes: '' }), /Someone who listed you in Beacon needs help\.$/);
});
