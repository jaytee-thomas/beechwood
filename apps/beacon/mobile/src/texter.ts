// Talks to the Beacon server, which sends texts, calls and emails with no Send button.
import { Refused, ask } from './connect.ts';
import { whoLine, type Me, type Place } from './alert.ts';

export type Reached = 'sent' | 'delivered' | 'failed';
export type ServerMessage = { people: string[]; emails: string[]; subject: string; text: string; spoken: string };
type Line = { phone: string; ok: boolean; id?: string };
export type ServerAnswer = { texts: Line[]; calls: Line[]; email: { ok: boolean } | null };

const headers = (v: Record<string, string>) => ({ Authorization: `Bearer ${v.key}` });

/** Sends to everyone at once. Tries twice, then gives up so the phone's own text can open instead. */
export async function sendAll(v: Record<string, string>, message: ServerMessage, doFetch: typeof fetch = fetch): Promise<ServerAnswer | null> {
  for (const last of [false, true]) {
    try {
      return (await ask(doFetch, { url: `${v.server}/api/alert`, headers: headers(v), body: message })) as ServerAnswer;
    } catch (e) {
      if (last || e instanceof Refused) return null;
    }
  }
  return null;
}

/** What the phone companies say happened to each text. */
export async function checkTexts(v: Record<string, string>, texts: Line[], doFetch: typeof fetch = fetch): Promise<Record<string, Reached>> {
  const sent = texts.filter((t) => t.ok && t.id);
  if (!sent.length) return {};
  try {
    const { states } = (await ask(doFetch, { url: `${v.server}/api/status`, headers: headers(v), body: { ids: sent.map((t) => t.id) } })) as { states: Record<string, string> };
    return Object.fromEntries(sent.map((t) => [t.phone, toReached(states[t.id!])]));
  } catch {
    return {};
  }
}
const toReached = (state?: string): Reached => (state === 'delivered' ? 'delivered' : state === 'undelivered' || state === 'failed' ? 'failed' : 'sent');

/** Texts from Beacon's own number have to say who it is, because nobody has that number saved. */
export const fromBeacon = (me: Me, words: string) => `Beacon alert${me.name ? ` for ${me.name}` : ''}: ${words}\nReply STOP to opt out.`;

/** What a phone call says out loud, twice. */
export function spokenWords(place: Place | null, me: Me): string {
  const who = me.name || 'Someone who listed you in Beacon';
  const where = place?.address ? ` They are near ${place.address}.` : '';
  const call = me.phone ? ` ${whoLine({ ...me, name: '' })}`.replace('My', 'Their').replace(/[()-]/g, ' ') : '';
  return `This is an emergency alert from Beacon. ${who} needs help.${where}${place ? ' Check your text messages for the exact location.' : ''}${call}`;
}
