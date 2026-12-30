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
// An iPhone sound file can't be played if Beacon is closed before it is finished,
// so while Beacon is on screen the file is finished and a new one started every minute.
const NEW_FILE_EVERY_MS = 60_000;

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

export const startSound = (startedAt: number): Promise<boolean> =>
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
      if (Platform.OS === 'ios' && !timer) {
        timer = setInterval(() => {
          inTurn(async () => {
            if (current === null || AppState.currentState !== 'active' || !isSoundOn()) return;
            await finishFile();
            collect(current, 'sound');
            await newFile();
          }).catch(() => {});
        }, NEW_FILE_EVERY_MS);
      }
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
