// Decides where recordings go while they are still being made. No phone features in here, so it can be tested.
import type { Connection, Kind } from './connect.ts';

export type Clip = { name: string; uri: string; size: number; kind: 'sound' | 'video' | 'locations' };
export const CLIP_SECONDS = { sound: 15, video: 20 };

// Only private places. A recording never goes to a public account by itself.
// Discord takes 20 MB for free, and Telegram takes 50 MB from a bot.
const LIMIT: Partial<Record<Kind, number>> = { discord: 20_000_000, telegram: 50_000_000 };
export const takesClips = (c: Connection) => c.kind in LIMIT;

const key = (c: Connection, f: Clip) => `${c.id}/${f.name}`;

/** What to send next. Sound goes first, because it is small and gets through on a weak signal. */
export function nextClip(accounts: Connection[], files: Clip[], done: Set<string>): { to: Connection; file: Clip; key: string } | null {
  for (const kind of ['sound', 'video'] as const) {
    for (const file of files) {
      if (file.kind !== kind || !file.size) continue;
      for (const to of accounts) {
        if (file.size <= (LIMIT[to.kind] ?? 0) && !done.has(key(to, file))) return { to, file, key: key(to, file) };
      }
    }
  }
  return null;
}

/** How to hand one file to one service. */
export function clipRequest(c: Connection, file: Clip): { url: string; fieldName: string; mimeType: string; parameters: Record<string, string> } {
  const ending = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = { m4a: 'audio/mp4', aac: 'audio/aac', mp4: 'video/mp4', mov: 'video/quicktime' }[ending] ?? 'application/octet-stream';
  const words = `${file.kind === 'sound' ? 'Sound' : 'Video'} from my Beacon alert`;
  if (c.kind === 'discord') {
    // 4096 means it arrives quietly, so the alert itself doesn't get buried in notifications.
    return { url: c.values.url, mimeType, fieldName: 'files[0]', parameters: { payload_json: JSON.stringify({ content: words, flags: 4096, allowed_mentions: { parse: [] } }) } };
  }
  const [method, fieldName] = ending === 'm4a' ? ['sendAudio', 'audio'] : ending === 'mp4' ? ['sendVideo', 'video'] : ['sendDocument', 'document'];
  return { url: `https://api.telegram.org/bot${c.values.token}/${method}`, mimeType, fieldName, parameters: { chat_id: c.values.chat, caption: words, disable_notification: 'true' } };
}
