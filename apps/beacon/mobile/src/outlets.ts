// The places Beacon can post to besides your people. No phone features in here, so it can be tested.
import { NO_ME, cleanPhone, whereLines, whoLine, type Me, type Place } from './alert.ts';

export type AppOutlet =
  | 'facebook' | 'instagram' | 'messenger' | 'tiktok' | 'snapchat' | 'x' | 'threads' | 'bluesky'
  | 'whatsapp' | 'telegram' | 'nextdoor' | 'reddit' | 'linkedin';
export type EmailOutlet = { id: string; name: string; address: string };
/** A number to call with one tap, such as the local police or a security desk. */
export type NumberOutlet = { id: string; name: string; phone: string };
/** Any other website or app page. Beacon copies the words and opens it. */
export type SiteOutlet = { id: string; name: string; url: string };
// links: your own page or group, for the apps where Beacon copies the words.
export type OutletSettings = {
  apps: AppOutlet[]; links: Partial<Record<AppOutlet, string>>; sites: SiteOutlet[];
  numbers: NumberOutlet[]; emails: EmailOutlet[]; publicLocation: boolean;
};

export const NO_OUTLETS: OutletSettings = { apps: [], links: {}, sites: [], numbers: [], emails: [], publicLocation: true };
export const MAX_EMAILS = 50;

// The location goes in every message. Public ones can be read by strangers, so a switch can leave it out there.
// copies: the app doesn't let others fill in the words, so Beacon copies them to paste.
const FILLED = 'Opens with your words filled in. You tap Post.';
const COPIED = 'Beacon copies your words. You paste them and tap Post.';
export const APPS: { id: AppOutlet; name: string; isPublic: boolean; how: string; copies?: boolean }[] = [
  { id: 'facebook', name: 'Facebook', isPublic: true, how: COPIED, copies: true },
  { id: 'instagram', name: 'Instagram', isPublic: true, how: COPIED, copies: true },
  { id: 'messenger', name: 'Messenger', isPublic: false, how: 'Beacon copies your words. You pick a chat and paste them.', copies: true },
  { id: 'whatsapp', name: 'WhatsApp', isPublic: false, how: 'You pick a chat and tap Send.' },
  { id: 'nextdoor', name: 'Nextdoor', isPublic: true, how: 'Reaches your neighbors. Opens with your words filled in.' },
  { id: 'x', name: 'X', isPublic: true, how: FILLED },
  { id: 'threads', name: 'Threads', isPublic: true, how: FILLED },
  { id: 'tiktok', name: 'TikTok', isPublic: true, how: COPIED, copies: true },
  { id: 'snapchat', name: 'Snapchat', isPublic: false, how: 'Beacon copies your words. You pick who gets them and paste.', copies: true },
  { id: 'telegram', name: 'Telegram', isPublic: false, how: 'You pick a chat and tap Send.' },
  { id: 'bluesky', name: 'Bluesky', isPublic: true, how: FILLED },
  { id: 'reddit', name: 'Reddit', isPublic: true, how: COPIED, copies: true },
  { id: 'linkedin', name: 'LinkedIn', isPublic: true, how: COPIED, copies: true },
];

// Ideas for the setup screens. People can add any others.
export const NUMBER_IDEAS = ['Local police', 'Sheriff', 'Fire department', 'Hospital', 'Doctor', 'Work security', 'School or campus security', 'Alarm company', 'Roadside help', 'Coast Guard'];
export const EMAIL_IDEAS = ['News station', 'Newspaper', 'Church', 'Work', 'School', 'Lawyer', 'Neighborhood group', 'Search and rescue group'];

const CALL_FOR_HELP = 'If you know me, please call me or check on me now.';

/** Public posts carry the time, because people may see them hours later. */
export function postText(place: Place | null, now: number, time: string, me: Me = NO_ME): string {
  const where = place ? `\n${whereLines(place, now, false)}` : '';
  // The phone number stays out of posts, because strangers can read them.
  const who = whoLine({ ...me, phone: '' });
  return `I need help. ${who ? `${who} ` : ''}${CALL_FOR_HELP}${where}\nPosted ${time}.`;
}
export const SAFE_POST = 'Update: I am safe now. Thank you for checking on me.';

/** The link that opens an app, with the words filled in where the app allows it. */
export function appLink(app: AppOutlet, words: string, link?: string): string {
  if (link) return link;
  const text = encodeURIComponent(words);
  switch (app) {
    case 'x': return `https://x.com/intent/post?text=${text}`;
    case 'threads': return `https://www.threads.com/intent/post?text=${text}`;
    case 'bluesky': return `https://bsky.app/intent/compose?text=${text}`;
    case 'whatsapp': return `https://wa.me/?text=${text}`;
    case 'nextdoor': return `https://nextdoor.com/sharekit/?source=beacon&body=${text}`;
    case 'telegram': {
      // Telegram wants a link of its own, so the map goes there and the words follow.
      const link = /https:\/\/\S+/.exec(words)?.[0];
      return link
        ? `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(words.replace(`${link}\n`, ''))}`
        : `https://t.me/share/url?url=${text}`;
    }
    case 'facebook': return 'https://www.facebook.com/';
    case 'instagram': return 'https://www.instagram.com/';
    case 'messenger': return 'https://www.messenger.com/';
    case 'tiktok': return 'https://www.tiktok.com/';
    case 'snapchat': return 'https://www.snapchat.com/';
    case 'reddit': return 'https://www.reddit.com/submit';
    case 'linkedin': return 'https://www.linkedin.com/feed/';
  }
}

/** One email to everyone at once. With more than one address, they can't see each other's. */
export function emailLink(addresses: string[], subject: string, words: string): string {
  const list = addresses.map((a) => encodeURIComponent(a).replace('%40', '@')).join(',');
  const [to, bcc] = addresses.length === 1 ? [list, ''] : ['', `bcc=${list}&`];
  return `mailto:${to}?${bcc}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(words)}`;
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

export function checkLink(typed: string): string | null {
  const text = typed.trim();
  const url = /^https?:\/\//i.test(text) ? text.replace(/^http:/i, 'https:') : `https://${text}`;
  return /^https:\/\/[^\s/@]+\.[^\s/@]{2,}(\/\S*)?$/.test(url) ? url : null;
}

export function checkSite(typed: { name: string; url: string }, others: SiteOutlet[]): { ok: true; name: string; url: string } | { ok: false; problem: string } {
  const name = typed.name.trim();
  const url = checkLink(typed.url);
  if (!name) return { ok: false, problem: 'Add a name.' };
  if (!url) return { ok: false, problem: 'Enter a full web address, like example.com/group.' };
  if (others.some((o) => o.url === url)) return { ok: false, problem: 'That one is already saved.' };
  return { ok: true, name, url };
}

export function checkNumber(typed: { name: string; phone: string }, others: NumberOutlet[]): { ok: true; name: string; phone: string } | { ok: false; problem: string } {
  const name = typed.name.trim();
  if (!name) return { ok: false, problem: 'Add a name.' };
  if (/^\D*[2-9]11\D*$/.test(typed.phone)) return { ok: false, problem: '911 already has its own button. Enter a regular number with area code.' };
  const phone = cleanPhone(typed.phone);
  if (!phone) return { ok: false, problem: 'Enter the full phone number, with area code.' };
  if (others.some((o) => o.phone === phone)) return { ok: false, problem: 'That number is already saved.' };
  return { ok: true, name, phone };
}

export function outletNames(s: OutletSettings): string[] {
  return [...APPS.filter((a) => s.apps.includes(a.id)).map((a) => a.name), ...s.sites.map((x) => x.name), ...s.emails.map((e) => e.name)];
}
