// Saves things on this phone only. Nothing here goes to a server.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActiveAlert, Person, RecordSettings } from './alert';
import { APPS, NO_OUTLETS, type OutletSettings } from './outlets';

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
    emails: s?.emails ?? NO_OUTLETS.emails,
    publicLocation: s?.publicLocation !== false,
  };
}
const AUTO_START = 'beacon.autoStart';
export const loadAutoStart = async () => (await read<boolean>(AUTO_START)) === true;
export const saveAutoStart = (on: boolean) => AsyncStorage.setItem(AUTO_START, JSON.stringify(on));

const RECORD = 'beacon.record';
export async function loadRecord(): Promise<RecordSettings> {
  const r = await read<Partial<RecordSettings>>(RECORD);
  return { sound: r?.sound === true, video: r?.video === true };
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
