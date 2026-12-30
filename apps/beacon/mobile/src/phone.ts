// Everything that talks to the phone itself: location, texts and calls.
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Linking, Share } from 'react-native';
import type { Person, Place, TextResult } from './alert';
import { appLink, emailLink, type AppOutlet } from './outlets';

export type LocationAccess = 'on' | 'ask' | 'blocked';

function toAccess(p: Location.LocationPermissionResponse): LocationAccess {
  if (p.granted) return 'on';
  return p.canAskAgain ? 'ask' : 'blocked';
}

export async function locationAccess(): Promise<LocationAccess> {
  try {
    return toAccess(await Location.getForegroundPermissionsAsync());
  } catch {
    return 'ask';
  }
}

export async function turnOnLocation(current: LocationAccess): Promise<LocationAccess> {
  try {
    if (current === 'blocked') {
      await Linking.openSettings();
      return current;
    }
    return toAccess(await Location.requestForegroundPermissionsAsync());
  } catch {
    return current;
  }
}

const toPlace = (l: Location.LocationObject): Place => ({
  latitude: l.coords.latitude,
  longitude: l.coords.longitude,
  accuracyMeters: l.coords.accuracy,
  at: l.timestamp,
});

/**
 * Starts looking for the location and returns a function that gives the best answer so far.
 * It never asks for permission and never waits, because a slow GPS must not hold up a call for help.
 */
export function startLocating(): () => Place | null {
  let best: Place | null = null;
  const keep = (l: Location.LocationObject | null) => {
    if (l && (!best || l.timestamp >= best.at)) best = toPlace(l);
  };
  (async () => {
    if ((await locationAccess()) !== 'on') return;
    Location.getLastKnownPositionAsync({ maxAge: 60 * 60 * 1000 }).then(keep).catch(() => {});
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).then(keep).catch(() => {});
  })();
  return () => best;
}

/** Follows the phone for as long as an alert is on. Returns a function that stops it. */
export function followPlace(onPlace: (place: Place) => void): () => void {
  let sub: Location.LocationSubscription | null = null;
  let stopped = false;
  (async () => {
    try {
      if ((await locationAccess()) !== 'on') return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 10 }, (l) => onPlace(toPlace(l)));
      if (stopped) sub.remove();
    } catch {}
  })();
  return () => {
    stopped = true;
    sub?.remove();
  };
}

/** Opens the phone's own text screen with everything filled in. The person taps Send. */
export async function openText(people: Person[], message: string, files: SMS.SMSAttachment[] = []): Promise<TextResult> {
  try {
    if (!(await SMS.isAvailableAsync())) return 'unavailable';
    const { result } = await SMS.sendSMSAsync(people.map((p) => p.phone), message, files.length ? { attachments: files } : undefined);
    return result;
  } catch {
    return 'unavailable';
  }
}

export async function call(number: string): Promise<boolean> {
  try {
    await Linking.openURL(`tel:${number}`);
    return true;
  } catch {
    return false;
  }
}

/** Opens a social app with the words ready. The person taps Post there. */
export async function openApp(app: AppOutlet, words: string): Promise<boolean> {
  try {
    if (app === 'facebook') await Clipboard.setStringAsync(words);
    await Linking.openURL(appLink(app, words));
    return true;
  } catch {
    return false;
  }
}

export async function openEmail(address: string, subject: string, words: string): Promise<boolean> {
  try {
    await Linking.openURL(emailLink(address, subject, words));
    return true;
  } catch {
    return false;
  }
}

/** The phone's own share menu, for every app Beacon doesn't know about. */
export async function openShareMenu(words: string): Promise<boolean> {
  try {
    await Share.share({ message: words });
    return true;
  } catch {
    return false;
  }
}
