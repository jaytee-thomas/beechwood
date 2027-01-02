// "Hey Siri, start Beacon" leaves a time stamp for us (see plugins/withSiri.js).
import { Platform, Settings } from 'react-native';

const FRESH_MS = 60_000; // ignore old requests, so opening Beacon tomorrow doesn't start an alert

function listen(KEY: string, start: () => void): () => void {
  if (Platform.OS !== 'ios') return () => {};
  let handled = 0;
  const check = () => {
    const asked = Number(Settings.get(KEY)) || 0;
    if (asked <= handled || Date.now() - asked > FRESH_MS) return;
    handled = asked;
    Settings.set({ [KEY]: 0 }); // used up, so a restart can't start a second alert
    start();
  };
  const watch = Settings.watchKeys(KEY, check);
  check();
  return () => Settings.clearWatch(watch);
}

/** Calls back when Siri was just asked to start Beacon. Returns a function that stops listening. */
export const onVoiceStart = (start: () => void) => listen('beaconVoiceStart', start);
/** Calls back when the person's own shortcut has just sent their text and opened Beacon. */
export const onTextSent = (start: () => void) => listen('beaconTextSent', start);

/** Keeps a copy of the phone numbers where the "Get My Beacon People" shortcut step can read them. */
export function sharePeople(phones: string[]): void {
  if (Platform.OS === 'ios') Settings.set({ beaconPeople: phones.join(',') });
}
/** True when the shortcut just asked Beacon for its people, so it texts the same list. */
export const usedOurPeople = (): boolean => Platform.OS === 'ios' && Date.now() - (Number(Settings.get('beaconPeopleUsed')) || 0) < 5 * 60_000;
