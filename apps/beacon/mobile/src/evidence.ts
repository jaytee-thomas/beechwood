// Keeps everything an alert gathers in one folder on this phone: sound, video and a list of locations.
// The files are never edited after they are saved.
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { gpsLine, mapLink, type Place } from './alert';

export type Saved = { startedAt: number; files: { name: string; uri: string; size: number; kind: 'sound' | 'video' | 'locations' }[] };

const works = Platform.OS !== 'web'; // the browser preview has no file storage
const root = () => new Directory(Paths.document, 'Alerts');
const folder = (startedAt: number) => new Directory(root(), String(startedAt));

function kindOf(name: string): Saved['files'][number]['kind'] {
  if (/\.(mov|mp4)$/i.test(name)) return 'video';
  return name.endsWith('.txt') ? 'locations' : 'sound';
}

export function beginEvidence(startedAt: number): void {
  if (!works) return;
  try {
    folder(startedAt).create({ intermediates: true, idempotent: true });
  } catch {}
}

export function logPlace(startedAt: number, place: Place): void {
  if (!works) return;
  try {
    const log = new File(folder(startedAt), 'locations.txt');
    if (!log.exists) log.create();
    log.writeSync(`${new Date(place.at).toISOString()}  ${gpsLine(place)}  ${mapLink(place)}\n`, { append: true });
  } catch {}
}

// Told each time finished files are put in an alert's folder.
let watcher: (startedAt: number) => void = () => {};
export const onCollected = (fn: (startedAt: number) => void) => {
  watcher = fn;
};

/**
 * Moves finished recordings out of the phone's temporary folders. Call it only for a kind that
 * isn't being recorded right now, or name the file still in use. It also rescues files left behind if Beacon was closed mid-alert.
 */
export function collect(startedAt: number, kind: 'sound' | 'video', inUse?: string): void {
  if (!works) return;
  const places =
    kind === 'video'
      ? [new Directory(Paths.cache, 'Camera')]
      : [new Directory(Paths.document, 'ExpoAudio'), new Directory(Paths.document, 'Audio')];
  beginEvidence(startedAt);
  let moved = false;
  for (const place of places) {
    try {
      if (!place.exists) continue;
      for (const item of place.list()) {
        if (!(item instanceof File) || !item.size || (inUse && item.name === inUse)) continue;
        const made = new Date(item.creationTime ?? item.lastModified ?? Date.now()).toISOString().replace(/[:.]/g, '-');
        item.moveSync(new File(folder(startedAt), `${kind}-${made}${item.extension}`));
        moved = true;
      }
    } catch {}
  }
  if (moved) watcher(startedAt);
}

export function listSaved(): Saved[] {
  if (!works) return [];
  try {
    if (!root().exists) return [];
    return root().list()
      .filter((d): d is Directory => d instanceof Directory && /^\d+$/.test(d.name))
      .map((d) => ({
        startedAt: Number(d.name),
        files: d.list().filter((f): f is File => f instanceof File)
          .map((f) => ({ name: f.name, uri: f.uri, size: f.size, kind: kindOf(f.name) }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((s) => s.files.length > 0)
      .sort((a, b) => b.startedAt - a.startedAt);
  } catch {
    return [];
  }
}

export function removeSaved(startedAt: number): boolean {
  try {
    folder(startedAt).delete();
    return true;
  } catch {
    return false;
  }
}

export function removeAllSaved(): void {
  if (works && root().exists) root().delete();
}

/** The address a texting app can read. Android needs a special kind. */
export const readable = (uri: string) => (Platform.OS === 'android' ? new File(uri).contentUri : uri);
