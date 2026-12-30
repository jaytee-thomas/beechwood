// "Hey Siri, start Beacon" leaves a time stamp for us (see plugins/withSiri.js).
import { Platform, Settings } from 'react-native';

const KEY = 'beaconVoiceStart';
const FRESH_MS = 60_000; // ignore old requests, so opening Beacon tomorrow doesn't start an alert
let handled = 0;

/** Calls back when Siri was just asked to start Beacon. Returns a function that stops listening. */
export function onVoiceStart(start: () => void): () => void {
  if (Platform.OS !== 'ios') return () => {};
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
