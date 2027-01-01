import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alert, callScript, health, status } from '../lib/server.js';

const KEY = 'test-key-test-key-test-key';
const env = { BEACON_KEY: KEY, TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'secret', TWILIO_FROM: '+18885550100', RESEND_API_KEY: 're', EMAIL_FROM: 'alerts@example.com' };
const ask = (body, key = KEY) => new Request('https://x.test/', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
const ID = `SM${'a'.repeat(32)}`;
function pretend(answer = () => [201, { sid: ID }]) {
  const calls = [];
  return { calls, doFetch: async (url, o) => { calls.push({ url, body: String(o.body ?? '') }); const [s, b] = answer(url, String(o.body ?? '')); return Response.json(b, { status: s }); } };
}
const help = { people: ['+12565550142', '+12565550117'], emails: ['a@example.com'], text: 'Help\nGPS 34.7, -86.6', spoken: 'Jay needs help' };

test('one request texts and calls everyone, and emails once', async () => {
  const net = pretend();
  const out = await (await alert(ask(help), env, net.doFetch)).json();
  assert.equal(net.calls.filter((c) => c.url.endsWith('/Messages.json')).length, 2);
  assert.equal(net.calls.filter((c) => c.url.endsWith('/Calls.json')).length, 2);
  assert.equal(net.calls.filter((c) => c.url.includes('resend')).length, 1);
  assert.equal(new URLSearchParams(net.calls[0].body).get('Body'), help.text);
  assert.ok(out.texts.every((t) => t.ok && t.id === ID) && out.email.ok);
});

test('one bad number never stops the others', async () => {
  const net = pretend((_, body) => (body.includes('0142') ? [400, { code: 21610 }] : [201, { sid: ID }]));
  const out = await (await alert(ask(help), env, net.doFetch)).json();
  assert.deepEqual(out.texts.map((t) => t.ok), [false, true]);
  assert.equal(out.texts[0].code, 21610);
});

test('without the key, nothing is sent', async () => {
  const net = pretend();
  for (const key of ['', 'wrong', KEY.slice(1)]) assert.equal((await alert(ask(help, key), env, net.doFetch)).status, 401);
  assert.equal((await alert(ask(help, ''), { ...env, BEACON_KEY: '' }, net.doFetch)).status, 401);
  assert.equal((await alert(ask(help, 'short'), { ...env, BEACON_KEY: 'short' }, net.doFetch)).status, 401);
  assert.equal((await status(ask({ ids: [ID] }, 'wrong'), env, net.doFetch)).status, 401);
  assert.equal(health(ask({}, 'wrong'), env).status, 401);
  assert.equal(net.calls.length, 0);
});

test('911, foreign, paid and too many numbers are refused', async () => {
  const net = pretend();
  for (const people of [['911'], ['+1911'], ['+447700900123'], ['+19005550100'], Array(21).fill('+12565550142'), 'x']) {
    assert.equal((await alert(ask({ ...help, people }), env, net.doFetch)).status, 400);
  }
  assert.equal((await status(ask({ ids: ['../Calls'] }), env, net.doFetch)).status, 400);
  assert.equal(net.calls.length, 0);
});

test('it says so when texting or email is not set up', async () => {
  const net = pretend();
  const bare = { BEACON_KEY: KEY };
  const out = await (await alert(ask(help), bare, net.doFetch)).json();
  assert.ok(out.texts.every((t) => !t.ok) && !out.email.ok && net.calls.length === 0);
  assert.deepEqual(await health(ask({}), bare).json(), { texts: false, calls: false, emails: false });
});

test('words in a call cannot break out of the script', () => {
  assert.ok(!callScript('</Say><Dial>+19005550100</Dial>').includes('<Dial>'));
});
