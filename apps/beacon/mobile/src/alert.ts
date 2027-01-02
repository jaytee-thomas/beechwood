// The rules of Beacon, with no phone features in here, so they can be tested on a computer.

import type { SendState } from './connect.ts';
import type { Reached } from './texter.ts';

export type Person = { id: string; name: string; phone: string };
export type Place = { latitude: number; longitude: number; accuracyMeters: number | null; at: number; address?: string };

// What happened to the text, as far as the phone tells us.
//   unknown: the phone can't say (Android never does)
//   auto: it went out with no tap, through the Beacon server or the Shortcuts app
//   unavailable: this device can't open a text (an iPad without texting, for example)
export type TextResult = 'opening' | 'sent' | 'cancelled' | 'unknown' | 'unavailable' | 'auto' | 'own';
// why: the reason Messages opened instead of the text going out by itself (iPhone only).
export type WhyMessages = 'not set up' | 'did not run' | 'no answer' | 'refused';
// stopped: the person stopped the recording.
// auto: how each connected account is doing.
// reached: what happened to each person's text, by phone number.
// located: the text opened with an exact location in it.
// posted: the outlets opened during this alert, so they can get an "I'm safe" update too.
export type ActiveAlert = { startedAt: number; result: TextResult; posted?: string[]; stopped?: boolean; located?: boolean; why?: WhyMessages; auto?: Record<string, SendState>; reached?: Record<string, Reached> };

/** An alert this old was probably left on by mistake. Beacon asks, but never turns one off by itself. */
export const isOld = (a: ActiveAlert, now: number) => now - a.startedAt > 60 * 60_000;

/** "7:08 PM" today, or "Thu, Dec 31, 7:08 PM" for any other day. */
export function sinceWhen(startedAt: number, now: number): string {
  const then = new Date(startedAt);
  const time = then.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (then.toDateString() === new Date(now).toDateString()) return time;
  return `${then.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${time}`;
}

export const MAX_PEOPLE = 20;
export const COUNTDOWN_SECONDS = 3;

/** Turns what was typed into a number the phone can text, or null if it isn't a full number. */
export function cleanPhone(typed: string): string | null {
  const text = typed.trim();
  if (!/^[+\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  if (text.startsWith('+')) {
    if (digits.startsWith('1')) return digits.length === 11 ? `+${digits}` : null;
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

export function showPhone(phone: string): string {
  const us = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return us ? `(${us[1]}) ${us[2]}-${us[3]}` : phone;
}

/** Checks a person before saving. Returns the words to show when something is wrong. */
export function checkPerson(
  typed: { name: string; phone: string },
  others: Person[],
): { ok: true; name: string; phone: string } | { ok: false; problem: string } {
  const name = typed.name.trim();
  if (!name) return { ok: false, problem: 'Add a name.' };
  const phone = cleanPhone(typed.phone);
  if (!phone) return { ok: false, problem: 'Enter the full phone number, with area code.' };
  const same = others.find((p) => p.phone === phone);
  if (same) return { ok: false, problem: `That number is already saved for ${same.name}.` };
  if (others.length >= MAX_PEOPLE) return { ok: false, problem: `You can have up to ${MAX_PEOPLE} people.` };
  return { ok: true, name, phone };
}

/** "Mom", "Mom and Dre", "Mom, Dre and Renee", "Mom, Dre, Renee and 4 more" */
export function joinNames(people: Person[]): string {
  const names = people.map((p) => p.name);
  if (names.length > 4) return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function mapLink(place: Place): string {
  return `https://maps.google.com/?q=${place.latitude.toFixed(6)},${place.longitude.toFixed(6)}`;
}

/** Latitude and longitude as numbers, with how far off they could be. */
export function gpsLine(place: Place): string {
  const feet = place.accuracyMeters === null ? '' : ` (within ${Math.max(1, Math.round(place.accuracyMeters * 3.281))} ft)`;
  return `GPS ${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}${feet}`;
}

/** Where the phone is, for any message. The numbers come first, and it says so when the location is old. */
export function whereLines(place: Place, now: number, withAddress = true): string {
  const minutesOld = Math.floor((now - place.at) / 60000);
  const lead = minutesOld >= 2 ? `I was here ${minutesOld} minutes ago:` : 'I am here:';
  const near = withAddress && place.address ? `\nNear ${place.address}` : '';
  return `${lead}\n${gpsLine(place)}${near}\n${mapLink(place)}`;
}

// Who is asking. People may not know the number, and rescuers may not know the person.
export type Me = { name: string; phone: string; notes: string };
export const NO_ME: Me = { name: '', phone: '', notes: '' };
export function whoLine(me: Me): string {
  const phone = me.phone ? `, ${showPhone(me.phone)}` : '';
  return me.name ? `This is ${me.name}${phone}.` : me.phone ? `My number is ${showPhone(me.phone)}.` : '';
}
const notesLine = (me: Me) => (me.notes ? `\nAbout me: ${me.notes}` : '');

export function helpText(place: Place | null, now: number, time: string, me: Me = NO_ME): string {
  const where = place ? whereLines(place, now) : 'My phone could not find my location.';
  const who = whoLine(me);
  return `I need help. ${where}\n${who ? `${who} ` : ''}Please call me now. Sent ${time}.${notesLine(me)}`;
}

export const EXACT_METERS = 30;
/** Good enough to walk up to: within about 100 feet, and from the last minute. */
export function isExact(place: Place | null, now: number): boolean {
  return !!place && place.accuracyMeters !== null && place.accuracyMeters <= EXACT_METERS && now - place.at < 60_000;
}

/** Keeps the more exact of two locations, unless it is more than 15 seconds older. People move. */
export function betterPlace(a: Place | null, b: Place): Place {
  if (!a) return b;
  if (Math.abs(a.at - b.at) > 15_000) return a.at > b.at ? a : b;
  const [offA, offB] = [a.accuracyMeters ?? Infinity, b.accuracyMeters ?? Infinity];
  return offA === offB ? (a.at > b.at ? a : b) : offA < offB ? a : b;
}

export function metersApart(a: Place, b: Place): number {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  return Math.hypot(x, (b.latitude - a.latitude) * rad) * 6_371_000;
}

export const SAFE_TEXT = 'I am safe now. Thank you.';
export const TEST_TEXT =
  'This is only a test. I added you to Beacon, so you may get a text like this if I ever need help. Please reply so I know it reached you.';

/** A text that already went out stays "sent", even if a second one is closed without sending. */
export function mergeResult(before: TextResult, latest: TextResult): TextResult {
  return before === 'sent' || before === 'auto' || before === 'own' ? before : latest;
}

/** Whole seconds left, worked out from the clock so a slow phone can't stretch the countdown. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

// Both start off. Turning one on is how the person agrees to be recorded.
// send: clips also go to connected private accounts while it records
export type RecordSettings = { sound: boolean; video: boolean; send: boolean };
export const NO_RECORDING: RecordSettings = { sound: false, video: false, send: true };
export function recordingLabel(r: RecordSettings): string {
  if (r.sound && r.video) return 'sound and video';
  return r.sound ? 'sound' : r.video ? 'video' : 'off';
}

export const showTime = (at: number): string =>
  new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
