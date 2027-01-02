// Sends the alert from your own number with no Send button, by running a shortcut you make once
// in Apple's Shortcuts app. Apple explains these links at
// support.apple.com/guide/shortcuts/use-x-callback-url-apdcd7f20a6f/ios
import { AppState, Linking, Platform } from 'react-native';
import { SHORTCUT_NAMES, STOPPED, readReason, readReturn, shortcutLink, type ShortcutResult } from './shortcutLink';

export const canUseShortcut = Platform.OS === 'ios';

let finishNow: ((result: ShortcutResult) => void) | null = null;
let endedAt = 0;
let reason = '';
/**
 * The shortcut's last step opens Beacon. If Beacon ran the shortcut itself, that step is not a new
 * alert. It proves the text before it went through. Returns false when the person really asked to start.
 */
export function isOurOwnStart(): boolean {
  if (finishNow) {
    finishNow('sent');
    return true;
  }
  return Date.now() - endedAt < 5000;
}

/**
 * Runs the shortcut and waits for the phone to come back to Beacon.
 * 'lost' means we came back without an answer, so nobody can say whether it was sent.
 */
export function runShortcut(name: string, words: string): Promise<ShortcutResult> {
  const id = String(Date.now());
  reason = '';
  return new Promise((resolve) => {
    let left = false;
    let back: ReturnType<typeof setTimeout> | undefined;
    let stuck: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: ShortcutResult) => {
      url.remove();
      state.remove();
      clearTimeout(back);
      clearTimeout(stuck);
      finishNow = null;
      endedAt = Date.now();
      resolve(result);
    };
    finishNow = finish;
    const url = Linking.addEventListener('url', (e) => {
      const result = readReturn(e.url, id);
      if (!result) return;
      reason = readReason(e.url);
      finish(result);
    });
    const state = AppState.addEventListener('change', (now) => {
      clearTimeout(back);
      if (now === 'background') left = true;
      // The answer arrives just after Beacon is back on screen, so give it a moment.
      if (now === 'active' && left) back = setTimeout(() => finish('lost'), 2500);
    });
    // iPhone may first ask if Beacon can open Shortcuts, so only start counting once that is answered.
    Linking.openURL(shortcutLink(name, words, id)).then(
      () => { stuck = setTimeout(() => { if (!left) finish('failed'); }, 6000); },
      () => finish('failed'),
    );
  });
}

/** Runs the test, trying each way the name may be spelled. Says which one worked, or why none did. */
export async function testShortcut(words: string): Promise<{ result: ShortcutResult; name: string; reason: string }> {
  const reasons: string[] = [];
  for (const name of SHORTCUT_NAMES) {
    const result = await runShortcut(name, words);
    if (result !== 'failed') return { result, name, reason: '' };
    reasons.push(reason);
    if (reason === STOPPED) break; // the person said no, so don't keep asking
    await new Promise((go) => setTimeout(go, 800)); // let Beacon come all the way back first
  }
  // Every wrong name gets the same answer. A different one comes from the shortcut itself, so show that.
  const odd = reasons.find((r) => r && reasons.filter((x) => x === r).length === 1);
  return { result: 'failed', name: SHORTCUT_NAMES[0], reason: odd ?? reasons[0] };
}

export const openNewShortcut = () => Linking.openURL('shortcuts://create-shortcut').then(() => true, () => false);
