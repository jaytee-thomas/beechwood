// Sends each finished clip off the phone while the alert is still recording,
// so the evidence is safe even if someone takes or breaks the phone.
import { File, UploadType } from 'expo-file-system';
import { clipRequest, nextClip, takesClips } from './clips';
import type { Connection } from './connect';
import { listSaved } from './evidence';
import { loadSentClips, saveSentClips } from './storage';

let running = false;
let again = false;
let sent = new Set<string>();
let sentFor = 0;
const count = () => new Set([...sent].map((k) => k.slice(k.indexOf('/') + 1))).size;

/** Sends whatever hasn't gone yet. Safe to call as often as you like. */
export async function sendClips(startedAt: number, connections: Connection[], onCount: (clips: number) => void): Promise<void> {
  const accounts = connections.filter(takesClips);
  if (!accounts.length) return;
  again = true;
  if (running) return;
  running = true;
  try {
    if (sentFor !== startedAt) {
      const saved = await loadSentClips();
      sent = new Set(saved?.startedAt === startedAt ? saved.keys : []);
      sentFor = startedAt;
    }
    let misses = 0;
    while (again) {
      again = false;
      const skip = new Set<string>();
      for (;;) {
        const files = listSaved().find((s) => s.startedAt === startedAt)?.files ?? [];
        const next = nextClip(accounts, files, new Set([...sent, ...skip]));
        if (!next) break;
        const how = clipRequest(next.to, next.file);
        let status = 0;
        try {
          const { url, ...options } = how;
          const task = new File(next.file.uri).createUploadTask(url, { ...options, httpMethod: 'POST', uploadType: UploadType.MULTIPART, sessionType: 'foreground' });
          status = (await task.uploadAsync()).status;
        } catch {}
        if (status >= 200 && status < 300) {
          misses = 0;
          sent.add(next.key);
          saveSentClips({ startedAt, keys: [...sent] }).catch(() => {});
          onCount(count());
        } else if (status >= 400 && status < 500 && status !== 429 && status !== 408) {
          skip.add(next.key); // this service won't take it, so let the others through
        } else {
          // Weak signal or a busy service. Wait a little longer each time, and give up after about 10 minutes.
          misses += 1;
          if (misses > 24) return;
          await new Promise((go) => setTimeout(go, Math.min(30_000, 2000 * misses)));
        }
      }
    }
  } finally {
    running = false;
  }
}
