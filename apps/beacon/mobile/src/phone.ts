// Everything that talks to the phone itself: location, texts and calls.
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import * as Mail from 'expo-mail-composer';
import * as SMS from 'expo-sms';
import { Linking, Platform, Share } from 'react-native';
import type { Person, Place, TextResult } from './alert';
import { APPS, appLink, emailLink, type AppOutlet } from './outlets';

// off: Location Services is off for the whole phone.
// approx: the phone only shares a rough area, because Precise Location is off.
export type LocationAccess = 'on' | 'approx' | 'ask' | 'blocked' | 'off';

function toAccess(p: Location.LocationPermissionResponse): LocationAccess {
  if (!p.granted) return p.canAskAgain ? 'ask' : 'blocked';
  return p.ios?.accuracy === 'reduced' || p.android?.accuracy === 'coarse' ? 'approx' : 'on';
}

export async function locationAccess(): Promise<LocationAccess> {
  try {
    if (!(await Location.hasServicesEnabledAsync())) return 'off';
    return toAccess(await Location.getForegroundPermissionsAsync());
  } catch {
    return 'ask';
  }
}

export async function turnOnLocation(current: LocationAccess): Promise<LocationAccess> {
  try {
    // Android can ask again for the exact location. iPhone only changes that in Settings.
    if (current === 'ask' || (current === 'approx' && Platform.OS === 'android')) {
      const next = toAccess(await Location.requestForegroundPermissionsAsync());
      if (current === 'ask' || next === 'on') return next;
    }
    await Linking.openSettings();
    return current;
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
 * Follows the phone with its most exact GPS setting, and starts over if the GPS gives up.
 * Returns a function that stops it.
 */
export function followPlace(onPlace: (place: Place) => void): () => void {
  let sub: Location.LocationSubscription | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let heardAt = Date.now();
  const again = () => {
    sub?.remove();
    sub = null;
    clearTimeout(retry);
    if (!stopped) retry = setTimeout(start, 2000);
  };
  const keep = (l: Location.LocationObject | null) => {
    if (!l || stopped) return;
    heardAt = Date.now();
    onPlace(toPlace(l));
  };
  const start = async () => {
    try {
      const next = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest, timeInterval: 2000 }, keep, again);
      if (stopped) next.remove();
      else sub = next;
    } catch {
      again();
    }
  };
  Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).then(keep).catch(() => {});
  start();
  // If nothing has come in for 5 seconds, ask a second way too.
  const poke = setInterval(() => {
    if (Date.now() - heardAt < 5000) return;
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }).then(keep).catch(() => {});
  }, 5000);
  return () => {
    stopped = true;
    clearInterval(poke);
    clearTimeout(retry);
    sub?.remove();
  };
}

/** The street address at a location, or null when the phone can't look it up (no signal, for example). */
export async function findAddress(place: Place): Promise<string | null> {
  try {
    const [a] = await Location.reverseGeocodeAsync(place);
    if (!a) return null;
    const street = [a.streetNumber, a.street].filter(Boolean).join(' ') || a.name;
    return [street, a.city, [a.region, a.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}

export const copy = (words: string) => Clipboard.setStringAsync(words).then(() => true, () => false);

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
export async function openApp(app: AppOutlet, words: string, link?: string): Promise<boolean> {
  try {
    if (APPS.find((a) => a.id === app)?.copies) await Clipboard.setStringAsync(words);
    await Linking.openURL(appLink(app, words, link));
    return true;
  } catch {
    return false;
  }
}

/** One email to everyone at once, ready to send. */
export async function openEmail(addresses: string[], subject: string, words: string): Promise<boolean> {
  try {
    if (Platform.OS === 'ios' && (await Mail.isAvailableAsync())) {
      await Mail.composeAsync({ [addresses.length === 1 ? 'recipients' : 'bccRecipients']: addresses, subject, body: words });
    } else await Linking.openURL(emailLink(addresses, subject, words));
    return true;
  } catch {
    return false;
  }
}

/** Any other website: copies the words, then opens it. */
export async function openSite(url: string, words: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(words);
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Opens an empty text. Beacon never writes to a help line or to 911 for you. */
export async function startText(number: string): Promise<boolean> {
  try {
    await Linking.openURL(`sms:${number}`);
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
