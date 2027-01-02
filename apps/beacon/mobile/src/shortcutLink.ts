// The links between Beacon and Apple's Shortcuts app. No phone features in here, so it can be tested.
// Siri runs a shortcut when you say its name, so the name is what you would say.
export const SHORTCUT_NAME = "I'm in trouble";
// The name has to match letter for letter, and iPhones like to add capitals and curly apostrophes.
export const SHORTCUT_NAMES = [SHORTCUT_NAME, "I'm In Trouble", "I'm in Trouble"].flatMap((n) => [n, n.replace("'", '\u2019')]);
export const STOPPED = 'You stopped it.';
// The first version only passed on Beacon's words. Anyone who made it can keep it.
export const OLD_SHORTCUT = 'Beacon Alert';
// follows: the shortcut asks Beacon who to text, so it always has the same people.
export type SavedShortcut = { name: string; phones: string[]; follows?: boolean };
/** The people in Beacon that the shortcut won't text. */
export const missingFrom = <T extends { phone: string }>(s: SavedShortcut, people: T[]): T[] => (s.follows ? [] : people.filter((p) => !s.phones.includes(p.phone)));
export type ShortcutResult = 'sent' | 'failed' | 'lost';

/** Runs a shortcut with the words as its input, then comes back to Beacon and says how it went. */
export function shortcutLink(name: string, words: string, id: string): string {
  const back = (how: 'sent' | 'failed') => encodeURIComponent(`beacon://texts-${how}?id=${id}`);
  return `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(words)}&x-success=${back('sent')}&x-cancel=${back('failed')}${encodeURIComponent(`&errorMessage=${encodeURIComponent(STOPPED)}`)}&x-error=${back('failed')}`;
}

/** Reads the link that brought us back. Anything that isn't the answer to this exact request is ignored. */
export function readReturn(url: string, id: string): ShortcutResult | null {
  const m = /^beacon:\/\/texts-(sent|failed)\/?\?id=(\d+)(?:&|$)/.exec(url);
  return m && m[2] === id ? (m[1] as ShortcutResult) : null;
}

/** What the iPhone said went wrong, when it said anything. */
export function readReason(url: string): string {
  const m = /[?&]errorMessage=([^&]*)/.exec(url);
  try {
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')).trim().slice(0, 200) : '';
  } catch {
    return '';
  }
}
