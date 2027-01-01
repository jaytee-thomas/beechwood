// The places Beacon can post to besides your people. No phone features in here, so it can be tested.
import { whereLines, type Place } from './alert.ts';

export type AppOutlet = 'x' | 'threads' | 'bluesky' | 'whatsapp' | 'facebook';
export type EmailOutlet = { id: string; name: string; address: string };
export type OutletSettings = { apps: AppOutlet[]; emails: EmailOutlet[]; publicLocation: boolean };

export const NO_OUTLETS: OutletSettings = { apps: [], emails: [], publicLocation: true };
export const MAX_EMAILS = 5;

// The location goes in every message. Public ones can be read by strangers, so a switch can leave it out there.
export const APPS: { id: AppOutlet; name: string; isPublic: boolean; how: string }[] = [
  { id: 'facebook', name: 'Facebook', isPublic: true, how: 'Beacon copies your words. You paste them and tap Post.' },
  { id: 'x', name: 'X', isPublic: true, how: 'Opens with your words filled in. You tap Post.' },
  { id: 'threads', name: 'Threads', isPublic: true, how: 'Opens with your words filled in. You tap Post.' },
  { id: 'bluesky', name: 'Bluesky', isPublic: true, how: 'Opens with your words filled in. You tap Post.' },
  { id: 'whatsapp', name: 'WhatsApp', isPublic: false, how: 'You pick a chat and tap Send.' },
];

const CALL_FOR_HELP = 'I need help. If you know me, please call me or check on me now.';

/** Public posts carry the time, because people may see them hours later. */
export function postText(place: Place | null, now: number, time: string): string {
  const where = place ? `\n${whereLines(place, now, false)}` : '';
  return `${CALL_FOR_HELP}${where}\nPosted ${time}.`;
}
export const SAFE_POST = 'Update: I am safe now. Thank you for checking on me.';

/** The link that opens an app with the words filled in. Facebook does not allow that, so it just opens. */
export function appLink(app: AppOutlet, words: string): string {
  const text = encodeURIComponent(words);
  switch (app) {
    case 'x': return `https://x.com/intent/post?text=${text}`;
    case 'threads': return `https://www.threads.com/intent/post?text=${text}`;
    case 'bluesky': return `https://bsky.app/intent/compose?text=${text}`;
    case 'whatsapp': return `https://wa.me/?text=${text}`;
    case 'facebook': return 'https://www.facebook.com/';
  }
}

export function emailLink(address: string, subject: string, words: string): string {
  return `mailto:${encodeURIComponent(address).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(words)}`;
}

export function checkEmail(
  typed: { name: string; address: string }, others: EmailOutlet[],
): { ok: true; name: string; address: string } | { ok: false; problem: string } {
  const name = typed.name.trim();
  const address = typed.address.trim();
  if (!name) return { ok: false, problem: 'Add a name.' };
  if (!/^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]{2,}$/.test(address)) return { ok: false, problem: 'Enter a full email address.' };
  if (others.some((e) => e.address.toLowerCase() === address.toLowerCase())) return { ok: false, problem: 'That email is already saved.' };
  if (others.length >= MAX_EMAILS) return { ok: false, problem: `You can have up to ${MAX_EMAILS} emails.` };
  return { ok: true, name, address };
}

export function outletNames(s: OutletSettings): string[] {
  return [...APPS.filter((a) => s.apps.includes(a.id)).map((a) => a.name), ...s.emails.map((e) => e.name)];
}
