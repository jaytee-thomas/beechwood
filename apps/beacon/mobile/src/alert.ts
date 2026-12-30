// The rules of Beacon, with no phone features in here, so they can be tested on a computer.

export type Person = { id: string; name: string; phone: string };
export type Place = { latitude: number; longitude: number; accuracyMeters: number | null; at: number };

// What happened to the text, as far as the phone tells us.
//   unknown: the phone can't say (Android never does)
//   unavailable: this device can't open a text (an iPad without texting, for example)
export type TextResult = 'opening' | 'sent' | 'cancelled' | 'unknown' | 'unavailable';
// stopped: the person stopped the recording.
// posted: the outlets opened during this alert, so they can get an "I'm safe" update too.
export type ActiveAlert = { startedAt: number; result: TextResult; posted?: string[]; stopped?: boolean };

export const MAX_PEOPLE = 3;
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

/** "Mom", "Mom and Dre", "Mom, Dre and Renee" */
export function joinNames(people: Person[]): string {
  const names = people.map((p) => p.name);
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

/** Where the phone is, for any message. Says so when the location is old. */
export function whereLines(place: Place, now: number): string {
  const minutesOld = Math.floor((now - place.at) / 60000);
  const lead = minutesOld >= 2 ? `I was here ${minutesOld} minutes ago:` : 'I am here:';
  return `${lead} ${mapLink(place)}\n${gpsLine(place)}`;
}

export function helpText(place: Place | null, now: number, time: string): string {
  const where = place ? whereLines(place, now) : 'My phone could not find my location.';
  return `I need help. Please call me now.\n${where}\nSent ${time}.`;
}

export const SAFE_TEXT = 'I am safe now. Thank you.';
export const TEST_TEXT =
  'This is only a test. I added you to Beacon, so you may get a text like this if I ever need help. Please reply so I know it reached you.';

/** A text that already went out stays "sent", even if a second one is closed without sending. */
export function mergeResult(before: TextResult, latest: TextResult): TextResult {
  return before === 'sent' ? 'sent' : latest;
}

/** Whole seconds left, worked out from the clock so a slow phone can't stretch the countdown. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

// Both start off. Turning one on is how the person agrees to be recorded.
export type RecordSettings = { sound: boolean; video: boolean };
export const NO_RECORDING: RecordSettings = { sound: false, video: false };
export function recordingLabel(r: RecordSettings): string {
  if (r.sound && r.video) return 'sound and video';
  return r.sound ? 'sound' : r.video ? 'video' : 'off';
}

export const showTime = (at: number): string =>
  new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
