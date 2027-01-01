// Saves things on this phone only. Nothing here goes to a server.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OLD_SHORTCUT, type SavedShortcut } from './shortcutLink';
import { NO_ME, type ActiveAlert, type Me, type Person, type RecordSettings } from './alert';
import { APPS, type OutletSettings } from './outlets';

const PEOPLE = 'beacon.people';
const ALERT = 'beacon.alert';

async function read<T>(key: string): Promise<T | null> {
  try {
    const saved = await AsyncStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

export async function loadPeople(): Promise<Person[]> {
  const people = await read<Person[]>(PEOPLE);
  return Array.isArray(people) ? people : [];
}
export const savePeople = (people: Person[]) => AsyncStorage.setItem(PEOPLE, JSON.stringify(people));

const OUTLETS = 'beacon.outlets';
export async function loadOutlets(): Promise<OutletSettings> {
  const s = await read<Partial<OutletSettings>>(OUTLETS);
  return {
    apps: APPS.map((a) => a.id).filter((id) => s?.apps?.includes(id)),
    links: s?.links ?? {},
    sites: s?.sites ?? [],
    numbers: s?.numbers ?? [],
    emails: s?.emails ?? [],
    publicLocation: s?.publicLocation !== false,
  };
}
const ME = 'beacon.me';
export const loadMe = async (): Promise<Me> => ({ ...NO_ME, ...(await read<Partial<Me>>(ME)) });
export const saveMe = (me: Me) => AsyncStorage.setItem(ME, JSON.stringify(me));

const SETUP = 'beacon.setupDone';
export const loadSetupDone = async () => (await read<boolean>(SETUP)) === true;
export const saveSetupDone = () => AsyncStorage.setItem(SETUP, 'true').catch(() => {});

// The shortcut that passed its test, with the numbers that were in it, or null when it is off.
const SHORTCUT = 'beacon.shortcut';
export async function loadShortcut(): Promise<SavedShortcut | null> {
  const saved = await read<SavedShortcut | string[]>(SHORTCUT);
  return Array.isArray(saved) ? { name: OLD_SHORTCUT, phones: saved } : saved;
}
export const saveShortcut = (s: SavedShortcut | null) => AsyncStorage.setItem(SHORTCUT, JSON.stringify(s));

// Which clips already left the phone, so a restart doesn't send them twice.
type SentClips = { startedAt: number; keys: string[] };
const SENT_CLIPS = 'beacon.sentClips';
export const loadSentClips = () => read<SentClips>(SENT_CLIPS);
export const saveSentClips = (s: SentClips) => AsyncStorage.setItem(SENT_CLIPS, JSON.stringify(s));

const AUTO_START = 'beacon.autoStart';
export const loadAutoStart = async () => (await read<boolean>(AUTO_START)) === true;
export const saveAutoStart = (on: boolean) => AsyncStorage.setItem(AUTO_START, JSON.stringify(on));

/** Only touches what Beacon saved. */
export async function eraseSettings(): Promise<void> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('beacon.'));
  await Promise.all(keys.map((k) => AsyncStorage.removeItem(k)));
}

const RECORD = 'beacon.record';
export async function loadRecord(): Promise<RecordSettings> {
  const r = await read<Partial<RecordSettings>>(RECORD);
  return { sound: r?.sound === true, video: r?.video === true, send: r?.send !== false };
}
export const saveRecord = (r: RecordSettings) => AsyncStorage.setItem(RECORD, JSON.stringify(r));

export const saveOutlets = (s: OutletSettings) => AsyncStorage.setItem(OUTLETS, JSON.stringify(s));

export const loadAlert = () => read<ActiveAlert>(ALERT);
export async function saveAlert(alert: ActiveAlert | null): Promise<void> {
  // An alert must carry on even if the phone's storage is full.
  try {
    if (alert) await AsyncStorage.setItem(ALERT, JSON.stringify(alert));
    else await AsyncStorage.removeItem(ALERT);
  } catch {}
}
