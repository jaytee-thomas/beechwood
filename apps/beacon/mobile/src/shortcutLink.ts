// The links between Beacon and Apple's Shortcuts app. No phone features in here, so it can be tested.
export const SHORTCUT_NAME = 'Beacon Alert';
export type ShortcutResult = 'sent' | 'failed' | 'lost';

/** Runs a shortcut with the words as its input, then comes back to Beacon and says how it went. */
export function shortcutLink(name: string, words: string, id: string): string {
  const back = (how: 'sent' | 'failed') => encodeURIComponent(`beacon://texts-${how}?id=${id}`);
  return `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(words)}&x-success=${back('sent')}&x-cancel=${back('failed')}&x-error=${back('failed')}`;
}

/** Reads the link that brought us back. Anything that isn't the answer to this exact request is ignored. */
export function readReturn(url: string, id: string): ShortcutResult | null {
  const m = /^beacon:\/\/texts-(sent|failed)\/?\?id=(\d+)(?:&|$)/.exec(url);
  return m && m[2] === id ? (m[1] as ShortcutResult) : null;
}
