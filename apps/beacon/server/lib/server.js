// Sends Beacon's texts, calls and emails. It keeps nothing: every alert arrives, goes out, and is forgotten.
import { createHash, timingSafeEqual } from 'node:crypto';

const MAX_PEOPLE = 20;
const MAX_EMAILS = 50;
// A full US or Canada number. Three-digit numbers like 911 can never match, and neither can paid 900 lines.
const PHONE = /^\+1(?!900)[2-9]\d{2}[2-9]\d{6}$/;
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const MESSAGE_ID = /^SM[0-9a-f]{32}$/;

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const hash = (text) => createHash('sha256').update(text).digest();

/** Only a phone that holds the secret key may use this server. */
export function allowed(request, env) {
  if (!env.BEACON_KEY || env.BEACON_KEY.length < 24) return false;
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  return timingSafeEqual(hash(given), hash(env.BEACON_KEY));
}

const canText = (env) => !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM);
const canEmail = (env) => !!(env.RESEND_API_KEY && env.EMAIL_FROM);

async function twilio(env, doFetch, path, form) {
  const answer = await doFetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/${path}`, {
    method: form ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64')}` },
    body: form ? new URLSearchParams(form) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const body = await answer.json().catch(() => ({}));
  // Twilio's code says what is wrong, for example 30032 for a number that isn't approved yet.
  if (!answer.ok) throw Object.assign(new Error('Twilio refused'), { code: body.code ?? answer.status });
  return body;
}

const forXml = (text) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const callScript = (spoken) => `<Response><Pause length="1"/><Say>${forXml(spoken)}</Say><Pause length="1"/><Say>${forXml(spoken)}</Say></Response>`;

/** Turns any failure into an answer, so one bad number never stops the others. */
const attempt = (work) => work.then((ok) => ({ ok: true, ...ok }), (e) => ({ ok: false, code: e.code ?? 'no answer' }));

export function health(request, env) {
  if (!allowed(request, env)) return reply(401, { error: 'Wrong key' });
  return reply(200, { texts: canText(env), calls: canText(env), emails: canEmail(env) });
}

export async function alert(request, env, doFetch = fetch) {
  if (!allowed(request, env)) return reply(401, { error: 'Wrong key' });
  const body = await request.json().catch(() => null);
  const people = body?.people ?? [];
  const emails = body?.emails ?? [];
  const text = body?.text;
  const spoken = body?.spoken ?? '';
  const fine =
    Array.isArray(people) && people.length <= MAX_PEOPLE && people.every((p) => typeof p === 'string' && PHONE.test(p)) &&
    Array.isArray(emails) && emails.length <= MAX_EMAILS && emails.every((e) => typeof e === 'string' && EMAIL.test(e)) &&
    typeof text === 'string' && text.length > 0 && text.length <= 1000 && typeof spoken === 'string' && spoken.length <= 600;
  if (!fine) return reply(400, { error: 'Bad request' });

  const off = { ok: false, code: 'not set up' };
  const [texts, calls, email] = await Promise.all([
    Promise.all([...new Set(people)].map(async (phone) => ({
      phone,
      ...(canText(env) ? await attempt(twilio(env, doFetch, 'Messages.json', { To: phone, From: env.TWILIO_FROM, Body: text }).then((m) => ({ id: m.sid }))) : off),
    }))),
    Promise.all(!spoken ? [] : [...new Set(people)].map(async (phone) => ({
      phone,
      ...(canText(env) ? await attempt(twilio(env, doFetch, 'Calls.json', { To: phone, From: env.TWILIO_FROM, Twiml: callScript(spoken) }).then(() => ({}))) : off),
    }))),
    !emails.length ? null : !canEmail(env) ? off : attempt(
      doFetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [env.EMAIL_FROM], bcc: emails, subject: String(body.subject ?? 'I need help').slice(0, 100), text }),
      }).then((r) => {
        if (!r.ok) throw Object.assign(new Error('Email refused'), { code: r.status });
        return {};
      }),
    ),
  ]);
  return reply(200, { texts, calls, email });
}

/** Asks whether texts really arrived. */
export async function status(request, env, doFetch = fetch) {
  if (!allowed(request, env)) return reply(401, { error: 'Wrong key' });
  const body = await request.json().catch(() => null);
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length > MAX_PEOPLE || !ids.every((id) => typeof id === 'string' && MESSAGE_ID.test(id))) return reply(400, { error: 'Bad request' });
  const states = await Promise.all(ids.map((id) => twilio(env, doFetch, `Messages/${id}.json`).then((m) => [id, m.status], () => [id, 'unknown'])));
  return reply(200, { states: Object.fromEntries(states) });
}
