// Films while Beacon is on screen. Phones shut the camera off for apps that aren't, so when Beacon
// comes back it starts a new clip. The sound recording covers the gaps, so the video has no sound of its own.
import { Camera, CameraView } from 'expo-camera';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { collect } from './evidence';

export const VIDEO_MINUTES = 10; // then the camera rests, to save battery for calls and location
const TAG = 'beacon-video';

export async function askForVideo(): Promise<boolean> {
  try {
    return (await Camera.requestCameraPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// Lets the screen finish and save the clip before the camera view goes away.
let finishClip: (() => Promise<void>) | null = null;
export const stopVideo = (): Promise<void> => finishClip?.() ?? Promise.resolve();

export type VideoState = 'starting' | 'on' | 'done' | 'failed';

export function VideoRecorder({ startedAt, secondsPerClip, onState }: { startedAt: number; secondsPerClip?: number; onState: (state: VideoState) => void }) {
  const camera = useRef<CameraView>(null);
  const [allowed, setAllowed] = useState(false);
  const loop = useRef({ ready: false, busy: false, gone: false, filmedMs: 0, misses: 0 });
  const tell = useRef(onState);
  tell.current = onState;

  const film = async () => {
    const s = loop.current;
    if (!s.ready || s.busy || s.gone || AppState.currentState !== 'active') return;
    const leftMs = VIDEO_MINUTES * 60_000 - s.filmedMs;
    if (leftMs < 1000) {
      deactivateKeepAwake(TAG).catch(() => {});
      return tell.current('done');
    }
    s.busy = true;
    const began = Date.now();
    tell.current('on');
    try {
      await camera.current?.recordAsync({ maxDuration: Math.min(secondsPerClip ?? Infinity, Math.floor(leftMs / 1000)), codec: 'avc1' });
    } catch {}
    const lasted = Date.now() - began;
    s.busy = false;
    s.filmedMs += lasted;
    s.misses = lasted < 1500 ? s.misses + 1 : 0;
    collect(startedAt, 'video');
    if (s.gone) return;
    if (s.misses >= 5) return tell.current('failed');
    setTimeout(film, lasted < 1500 ? 600 : 50);
  };

  useEffect(() => {
    const s = loop.current;
    s.gone = false;
    collect(startedAt, 'video'); // anything left from before Beacon was closed
    activateKeepAwakeAsync(TAG).catch(() => {});
    Camera.getCameraPermissionsAsync()
      .then((p) => (p.granted ? setAllowed(true) : tell.current('failed')))
      .catch(() => tell.current('failed'));
    const finish = async () => {
      s.gone = true;
      try {
        camera.current?.stopRecording();
      } catch {}
      for (let waited = 0; s.busy && waited < 3000; waited += 100) await new Promise((go) => setTimeout(go, 100));
    };
    finishClip = finish;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        s.misses = 0;
        setTimeout(film, 600);
      }
    });
    return () => {
      s.gone = true;
      sub.remove();
      deactivateKeepAwake(TAG).catch(() => {});
      if (finishClip === finish) finishClip = null;
    };
  }, []);

  if (!allowed) return null;
  return (
    <CameraView
      ref={camera} style={{ flex: 1 }} mode="video" mute facing="back" videoQuality="720p" videoBitrate={2_500_000}
      onCameraReady={() => { loop.current.ready = true; film(); }} onMountError={() => tell.current('failed')}
    />
  );
}
