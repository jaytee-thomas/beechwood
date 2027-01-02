// Texts that go out with no Send button, through Apple's Critical Messaging (iPhone, iOS 18.2 or newer).
// The iPhone side is modules/beacon-texts. Apple only lets it send while Beacon is not on screen.
import { requireOptionalNativeModule } from 'expo';
import { Settings } from 'react-native';
import { whoLine, type Me, type Place } from './alert';
import { runShortcut } from './shortcut';

type Answers = Record<string, string>; // phone number to answer
type Native = {
  mostPeople(): number;
  ask(phones: string[]): Promise<Answers>;
  status(phones: string[]): Promise<Answers>;
  send(words: string, phones: string[]): Promise<Answers>;
  sendWhenAway(words: string, phones: string[], seconds: number): Promise<Answers>;
};
const native = requireOptionalNativeModule<Native>('BeaconTexts');

/** How many people Apple lets Beacon text by itself. 0 when this phone can't do it. */
export function mostPeople(): number {
  try {
    return native?.mostPeople() ?? 0;
  } catch {
    return 0;
  }
}

const approved = (a: Answers) => Object.keys(a).filter((phone) => a[phone] === 'approved');

/** The phone numbers the person already allowed. */
export async function allowedTexts(phones: string[]): Promise<string[]> {
  if (!native || !phones.length) return [];
  return native.status(phones).then(approved, () => []);
}

/** Shows Apple's question for each person. Everyone is asked together, because a new request replaces the last one. */
export async function askToText(phones: string[]): Promise<{ allowed: string[]; problem: string }> {
  if (!native) return { allowed: [], problem: 'This phone cannot do it.' };
  try {
    return { allowed: approved(await native.ask(phones.slice(0, mostPeople() || phones.length))), problem: '' };
  } catch (e) {
    return { allowed: [], problem: e instanceof Error ? e.message : String(e) };
  }
}

const OFF_SCREEN_SECONDS = 8;
/**
 * Texts everyone allowed. If Apple wants Beacon off the screen first, it hops to the Shortcuts app and back.
 * The hop asks for a shortcut that doesn't exist, so nothing runs there.
 */
export async function sendDirect(words: string, phones: string[]): Promise<Answers> {
  if (!native || !phones.length) return {};
  try {
    const first = await native.send(words, phones);
    const left = phones.filter((p) => first[p] === 'foreground');
    if (!left.length) return first;
    const later = native.sendWhenAway(words, left, OFF_SCREEN_SECONDS);
    runShortcut('Beacon hop', '');
    return { ...first, ...(await later) };
  } catch (e) {
    return Object.fromEntries(phones.map((p) => [p, e instanceof Error ? e.message : String(e)]));
  }
}

/** Leaves what Siri needs to write the text while Beacon is closed. */
export function prepareSiri(me: Me): void {
  if (native) Settings.set({ beaconWho: whoLine(me), beaconNotes: me.notes });
}
export function keepPlaceForSiri(p: Place): void {
  if (native) Settings.set({ beaconPlace: [p.latitude, p.longitude, p.accuracyMeters ?? -1, p.at].join(',') });
}
/** Part of Erase everything. */
export function forgetSiri(): void {
  if (native) Settings.set({ beaconPeople: '', beaconWho: '', beaconNotes: '', beaconPlace: '', beaconSentTo: '', beaconSentAt: 0, beaconSentNote: '', beaconTestUntil: 0 });
}
/** For the next 10 minutes, a text started with Siri says it is only a test. */
export const TEST_MINUTES = 10;
export function makeSiriATest(on: boolean): void {
  if (native) Settings.set({ beaconTestUntil: on ? Date.now() + TEST_MINUTES * 60_000 : 0 });
}

/** What happened the last time Siri sent the texts, or null if that was a while ago. */
export function lastSiriSend(withinMs: number): { to: string[]; note: string } | null {
  if (!native || Date.now() - (Number(Settings.get('beaconSentAt')) || 0) > withinMs) return null;
  return { to: String(Settings.get('beaconSentTo') ?? '').split(',').filter(Boolean), note: String(Settings.get('beaconSentNote') ?? '') };
}
