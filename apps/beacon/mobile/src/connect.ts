// Accounts Beacon can post to by itself, straight from the phone. No phone features in here, so it can be tested.
import { gpsLine, mapLink, type Place } from './alert.ts';

export type Kind = 'texts' | 'bluesky' | 'mastodon' | 'discord' | 'slack' | 'telegram' | 'ntfy' | 'hook';
export type Connection = { id: string; kind: Kind; name: string; values: Record<string, string> };
export type Message = { title: string; words: string; place: Place | null; urgent: boolean };
export type SendState = 'sending' | 'sent' | 'failed';

type Field = { key: string; label: string; secret?: boolean };
type Service = { kind: Kind; name: string; about: string; isPublic: boolean; testing?: true; steps: string[]; fields: Field[]; site?: string };

export const SERVICES: Service[] = [
  {
    kind: 'texts', testing: true, name: 'Beacon texting', about: 'Texts, calls and emails everyone with no Send button. Testing only: it needs your own Beacon server.', isPublic: false,
    steps: ['Set up the Beacon server. The steps are in apps/beacon/server/README.md.', 'Type its web address and the secret key you made.'],
    fields: [{ key: 'server', label: 'Server address' }, { key: 'key', label: 'Secret key', secret: true }],
  },
  {
    kind: 'bluesky', name: 'Bluesky', about: 'Posts to everyone who follows you.', isPublic: true, site: 'https://bsky.app/settings/app-passwords',
    steps: ['Open Bluesky and go to Settings, Privacy and security, App passwords.', 'Add one named Beacon and copy it. This is not your real password.', 'Type your handle and paste the app password here.'],
    fields: [{ key: 'handle', label: 'Your handle, like name.bsky.social' }, { key: 'password', label: 'App password', secret: true }],
  },
  {
    kind: 'discord', name: 'Discord', about: 'Posts in a channel on a server you run. Can also keep your recordings.', isPublic: false,
    steps: ['On a computer, open your Discord server and pick the channel.', 'Open Edit Channel, Integrations, Webhooks, then New Webhook.', 'Copy the webhook URL and paste it here.'],
    fields: [{ key: 'url', label: 'Webhook URL', secret: true }],
  },
  {
    kind: 'telegram', name: 'Telegram', about: 'Messages a group or channel. Can also keep your recordings.', isPublic: false, site: 'https://t.me/BotFather',
    steps: ['In Telegram, message BotFather, send /newbot, and copy the token it gives you.', 'Add your new bot to your group.', 'Send /start in that group, then paste the token here. Beacon finds the group.'],
    fields: [{ key: 'token', label: 'Bot token', secret: true }],
  },
  {
    kind: 'ntfy', name: 'Phone alarm (ntfy)', about: 'Sends an urgent notification to any number of phones.', isPublic: false, site: 'https://ntfy.sh/app',
    steps: ['Ask each person to install the free ntfy app.', 'In ntfy, they tap + and type the secret name below.', 'Share that name only with people you trust. Anyone who has it can read your alerts.'],
    fields: [{ key: 'topic', label: 'Secret name' }],
  },
  {
    kind: 'slack', name: 'Slack', about: 'Posts in a channel at your work or group.', isPublic: false, site: 'https://api.slack.com/apps',
    steps: ['Create a Slack app and turn on Incoming Webhooks.', 'Add it to a channel.', 'Copy the webhook URL and paste it here.'],
    fields: [{ key: 'url', label: 'Webhook URL', secret: true }],
  },
  {
    kind: 'mastodon', name: 'Mastodon', about: 'Posts to everyone who follows you.', isPublic: true,
    steps: ['On your server, open Preferences, Development, New application.', 'Allow only write:statuses, then save.', 'Copy the access token and paste it here.'],
    fields: [{ key: 'server', label: 'Your server, like mastodon.social' }, { key: 'token', label: 'Access token', secret: true }],
  },
  {
    kind: 'hook', name: 'IFTTT, Zapier or Make', about: 'Passes your alert on to hundreds of other services, such as a Facebook Page.', isPublic: true, site: 'https://ifttt.com/maker_webhooks',
    steps: ['Create an automation that starts with a webhook.', 'Pick what it does next, such as post to your Facebook Page.', 'Copy the webhook address and paste it here. Some of these services charge a fee.'],
    fields: [{ key: 'url', label: 'Webhook address', secret: true }],
  },
];
// The server has one shared key, so it is not offered in the app that goes to the stores.
export const OFFERED = SERVICES.filter((s) => !s.testing);
export const serviceOf = (kind: Kind) => SERVICES.find((s) => s.kind === kind)!;

/** A name nobody can guess, because anyone who knows it can read the alerts. */
export function secretTopic(random: () => number = Math.random): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  return `beacon-${Array.from({ length: 24 }, () => letters[Math.floor(random() * letters.length)]).join('')}`;
}

/** Tidies what was typed. Returns the words to show when something is wrong. */
export function checkValues(kind: Kind, typed: Record<string, string>): { ok: true; values: Record<string, string> } | { ok: false; problem: string } {
  const values: Record<string, string> = {};
  for (const f of serviceOf(kind).fields) {
    values[f.key] = (typed[f.key] ?? '').trim();
    if (!values[f.key]) return { ok: false, problem: 'Fill in every box.' };
  }
  const bad = (problem: string) => ({ ok: false as const, problem });
  if (kind === 'bluesky') {
    values.handle = values.handle.replace(/^@/, '').toLowerCase();
    if (!values.handle.includes('.')) values.handle += '.bsky.social';
    if (!/^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/.test(values.password)) return bad('That is not an app password. It looks like abcd-efgh-ijkl-mnop.');
  }
  if (kind === 'texts') {
    values.server = `https://${values.server.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
    if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(values.server)) return bad('That is not a server address.');
    if (values.key.length < 24) return bad('The secret key has at least 24 letters and numbers.');
  }
  if (kind === 'discord' && !/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(values.url)) return bad('That is not a Discord webhook URL.');
  if (kind === 'slack' && !/^https:\/\/hooks\.slack(-gov)?\.com\/\S+$/.test(values.url)) return bad('That is not a Slack webhook URL.');
  if (kind === 'telegram' && !/^\d+:[\w-]{30,}$/.test(values.token)) return bad('That is not a bot token. Copy the whole line from BotFather.');
  if (kind === 'ntfy' && !/^[\w-]{12,64}$/.test(values.topic)) return bad('Use at least 12 letters or numbers, with no spaces.');
  if (kind === 'mastodon') {
    values.server = values.server.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(values.server)) return bad('That is not a server name.');
  }
  if (kind === 'hook' && !/^https:\/\/[^\s/]+\.[^\s/]+\/\S+$/.test(values.url)) return bad('That is not a web address. It must start with https://');
  return { ok: true, values };
}

type Ask = { url: string; body?: unknown; headers?: Record<string, string> };
const WAIT_MS = 12_000;

export async function ask(doFetch: typeof fetch, { url, body, headers }: Ask): Promise<unknown> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const reply = await doFetch(url, {
      method: body === undefined ? 'GET' : 'POST', signal: stop.signal,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!reply.ok) throw new Refused(reply.status);
    const text = await reply.text();
    try {
      return JSON.parse(text);
    } catch {
      return text; // Slack answers with plain words
    }
  } finally {
    clearTimeout(timer);
  }
}
/** The service answered, and said no. */
export class Refused extends Error {
  status: number;
  constructor(status: number) {
    super(`Refused (${status})`);
    this.status = status;
  }
}

const bytes = (text: string) => encodeURIComponent(text).replace(/%[0-9A-F]{2}/g, 'x').length;
/** Bluesky needs to be told where a link starts and ends, counted in bytes. */
export function linkSpots(text: string) {
  return Array.from(text.matchAll(/https:\/\/\S+/g), (m) => ({
    index: { byteStart: bytes(text.slice(0, m.index)), byteEnd: bytes(text.slice(0, m.index + m[0].length)) },
    features: [{ $type: 'app.bsky.richtext.facet#link', uri: m[0] }],
  }));
}

const signIn = (v: Record<string, string>, doFetch: typeof fetch) =>
  ask(doFetch, { url: 'https://bsky.social/xrpc/com.atproto.server.createSession', body: { identifier: v.handle, password: v.password } }) as Promise<{ did: string; accessJwt: string }>;

/** Sends one message to one place. Throws if it did not go through. */
export async function send({ kind, values: v }: Connection, m: Message, doFetch: typeof fetch = fetch): Promise<void> {
  switch (kind) {
    case 'texts':
      throw new Error('Beacon texting goes through texter.ts');
    case 'bluesky': {
      const { did, accessJwt } = await signIn(v, doFetch);
      const record = { $type: 'app.bsky.feed.post', text: m.words, createdAt: new Date().toISOString(), facets: linkSpots(m.words) };
      await ask(doFetch, { url: 'https://bsky.social/xrpc/com.atproto.repo.createRecord', headers: { Authorization: `Bearer ${accessJwt}` }, body: { repo: did, collection: 'app.bsky.feed.post', record } });
      return;
    }
    case 'mastodon':
      await ask(doFetch, { url: `https://${v.server}/api/v1/statuses`, headers: { Authorization: `Bearer ${v.token}` }, body: { status: m.words, visibility: 'public' } });
      return;
    case 'discord':
      await ask(doFetch, { url: v.url, body: { content: m.urgent ? `@everyone ${m.words}` : m.words, allowed_mentions: { parse: m.urgent ? ['everyone'] : [] } } });
      return;
    case 'slack':
      await ask(doFetch, { url: v.url, body: { text: m.urgent ? `<!channel> ${m.words}` : m.words } });
      return;
    case 'telegram':
      await ask(doFetch, { url: `https://api.telegram.org/bot${v.token}/sendMessage`, body: { chat_id: v.chat, text: m.words } });
      return;
    case 'ntfy':
      await ask(doFetch, { url: 'https://ntfy.sh/', body: { topic: v.topic, title: m.title, message: m.words, priority: m.urgent ? 5 : 3, ...(m.place ? { click: mapLink(m.place) } : {}) } });
      return;
    case 'hook':
      // IFTTT reads value1 to value3. The others read whichever they like.
      await ask(doFetch, {
        url: v.url,
        body: {
          value1: m.words, value2: m.place ? mapLink(m.place) : '', value3: m.place ? gpsLine(m.place) : '',
          title: m.title, text: m.words, latitude: m.place?.latitude ?? null, longitude: m.place?.longitude ?? null,
        },
      });
  }
}

/** Keeps trying for a while, because a phone in trouble often has a weak signal. */
export async function sendHard(c: Connection, m: Message, doFetch: typeof fetch = fetch, pauses = [2000, 5000, 15_000]): Promise<boolean> {
  for (const pause of [...pauses, null]) {
    try {
      await send(c, m, doFetch);
      return true;
    } catch (e) {
      // A wrong password won't get better by trying again. A busy service might.
      if (e instanceof Refused && e.status < 500 && e.status !== 429) return false;
      if (pause === null) return false;
      await new Promise((go) => setTimeout(go, pause));
    }
  }
  return false;
}

/** Checks a new connection without posting anything, where the service allows that. */
export async function prepare(kind: Kind, values: Record<string, string>, doFetch: typeof fetch = fetch): Promise<{ ok: true; name: string; values: Record<string, string> } | { ok: false; problem: string }> {
  const service = serviceOf(kind);
  try {
    if (kind === 'bluesky') {
      await signIn(values, doFetch);
      return { ok: true, name: `Bluesky @${values.handle}`, values };
    }
    if (kind === 'texts') {
      const can = (await ask(doFetch, { url: `${values.server}/api/health`, headers: { Authorization: `Bearer ${values.key}` } })) as { texts?: boolean };
      if (!can.texts) return { ok: false, problem: 'The server answered, but texting is not set up on it yet.' };
      return { ok: true, name: 'Beacon texting', values };
    }
    if (kind === 'discord') {
      const hook = (await ask(doFetch, { url: values.url })) as { name?: string };
      return { ok: true, name: hook?.name ? `Discord (${hook.name})` : 'Discord', values };
    }
    if (kind === 'telegram') {
      type Chat = { id: number; title?: string; first_name?: string };
      const seen = (await ask(doFetch, { url: `https://api.telegram.org/bot${values.token}/getUpdates` })) as { result?: Record<string, { chat?: Chat }>[] };
      const chats = (seen.result ?? []).flatMap((u) => [u.message?.chat, u.my_chat_member?.chat, u.channel_post?.chat]).filter((c): c is Chat => !!c);
      const chat = chats.filter((c) => c.title).pop() ?? chats.pop();
      if (!chat) return { ok: false, problem: 'No group found yet. Add the bot to your group, send /start there, then try again.' };
      return { ok: true, name: `Telegram (${chat.title ?? chat.first_name ?? 'chat'})`, values: { ...values, chat: String(chat.id) } };
    }
    return { ok: true, name: kind === 'mastodon' ? `Mastodon (${values.server})` : service.name, values };
  } catch (e) {
    return { ok: false, problem: e instanceof Refused ? `${service.name} did not accept that. Check it and try again.` : `Could not reach ${service.name}. Check your internet and try again.` };
  }
}
