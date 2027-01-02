// Records sound from the start of the alert until Beacon is told to stop.
import {
  AudioModule, AudioQuality, IOSOutputFormat, getRecordingPermissionsAsync, requestNotificationPermissionsAsync,
  requestRecordingPermissionsAsync, setAudioModeAsync, type AudioRecorder, type RecordingOptions,
} from 'expo-audio';
import { AppState, Platform } from 'react-native';
import { collect } from './evidence';

// Small files, so a sound recording can go out in a text. About 0.4 MB a minute.
// Android writes .aac, which still plays if the phone dies partway through.
const OPTIONS: RecordingOptions = {
  directory: 'document', extension: Platform.OS === 'android' ? '.aac' : '.m4a',
  sampleRate: 22050, numberOfChannels: 1, bitRate: 48000,
  android: { outputFormat: 'aac_adts', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: {},
};
// An iPhone sound file can't be played if Beacon is closed before it is finished, so a new one
// is started every minute, or sooner when clips are being sent off the phone as they are made.

let recorder: AudioRecorder | null = null;
let current: number | null = null; // the alert we are recording for
let timer: ReturnType<typeof setInterval> | null = null;
let queue: Promise<unknown> = Promise.resolve();

// One step at a time, so starting and stopping can't trip over each other.
const inTurn = <T,>(step: () => Promise<T>): Promise<T> => {
  const next = queue.then(step, step);
  queue = next.catch(() => {});
  return next;
};

async function finishFile(): Promise<void> {
  const old = recorder;
  recorder = null;
  try {
    await old?.stop();
  } catch {}
  try {
    old?.release();
  } catch {}
}

/** Starts the next file before finishing the last one, so the microphone never stops. */
async function nextFile(): Promise<void> {
  const old = recorder;
  if (!old || current === null) return;
  // Android may not let an app that is off screen start the microphone again. Keep the file that works.
  if (Platform.OS === 'android' && AppState.currentState !== 'active') return;
  try {
    await newFile();
    if (!isSoundOn()) throw new Error('The new file did not start');
  } catch {
    try {
      if (recorder !== old) recorder?.release();
    } catch {}
    recorder = old;
    // If the phone won't run two at once, swap them, but only on screen, where it is sure to start again.
    if (AppState.currentState !== 'active') return;
    await finishFile();
    await newFile();
    collect(current, 'sound', nameOf(recorder));
    return;
  }
  try {
    await old.stop();
  } catch {}
  try {
    old.release();
  } catch {}
  collect(current, 'sound', nameOf(recorder));
}
const nameOf = (r: AudioRecorder | null) => r?.uri?.split('/').pop();

async function newFile(): Promise<void> {
  const made = new AudioModule.AudioRecorder(OPTIONS);
  await made.prepareToRecordAsync();
  made.record();
  recorder = made;
}

export async function askForSound(): Promise<boolean> {
  try {
    if (!(await requestRecordingPermissionsAsync()).granted) return false;
    // Android shows a notice while it records behind another app. Recording works without it.
    if (Platform.OS === 'android') await requestNotificationPermissionsAsync().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const isSoundOn = () => {
  try {
    return !!recorder?.isRecording;
  } catch {
    return false;
  }
};

export const startSound = (startedAt: number, secondsPerFile = 60): Promise<boolean> =>
  inTurn(async () => {
    try {
      if (current === startedAt && isSoundOn()) return true;
      if (!(await getRecordingPermissionsAsync()).granted) return false;
      await finishFile();
      collect(startedAt, 'sound');
      await setAudioModeAsync({
        allowsRecording: true, allowsBackgroundRecording: true, playsInSilentMode: true,
        shouldPlayInBackground: true, interruptionMode: 'mixWithOthers',
      });
      await newFile();
      current = startedAt;
      if (timer) clearInterval(timer);
      timer = Platform.OS === 'ios' || secondsPerFile < 60
        ? setInterval(() => {
            inTurn(async () => {
              if (isSoundOn()) await nextFile();
            }).catch(() => {});
          }, secondsPerFile * 1000)
        : null;
      return true;
    } catch {
      return false;
    }
  });

export const stopSound = (): Promise<void> =>
  inTurn(async () => {
    if (timer) clearInterval(timer);
    timer = null;
    await finishFile();
    if (current !== null) collect(current, 'sound');
    current = null;
    await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false }).catch(() => {});
  });
