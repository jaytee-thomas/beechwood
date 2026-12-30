import { Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold, useFonts } from '@expo-google-fonts/archivo';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NO_RECORDING, SAFE_TEXT, helpText, mergeResult, showTime, type ActiveAlert, type Person, type Place, type RecordSettings } from './src/alert';
import { beginEvidence, listSaved, logPlace, readable } from './src/evidence';
import { NO_OUTLETS, outletNames, postText, type OutletSettings } from './src/outlets';
import { followPlace, locationAccess, openText, startLocating, turnOnLocation, type LocationAccess } from './src/phone';
import { After } from './src/screens/After';
import { Countdown } from './src/screens/Countdown';
import { Home } from './src/screens/Home';
import { Outlets } from './src/screens/Outlets';
import { People } from './src/screens/People';
import { Recording } from './src/screens/Recording';
import { startSound, stopSound } from './src/sound';
import { Voice } from './src/screens/Voice';
import { loadAlert, loadAutoStart, loadOutlets, loadPeople, loadRecord, saveAlert, saveAutoStart, saveOutlets, savePeople, saveRecord } from './src/storage';
import { useTheme } from './src/theme';
import { onVoiceStart } from './src/voice';
import { stopVideo } from './src/VideoRecorder';

type Screen = 'home' | 'people' | 'outlets' | 'recording' | 'voice' | 'countdown';

export default function App() {
  const t = useTheme();
  const [fontsReady, fontProblem] = useFonts({ Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold });
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [people, setPeople] = useState<Person[]>([]);
  const [outlets, setOutlets] = useState<OutletSettings>(NO_OUTLETS);
  const [record, setRecord] = useState<RecordSettings>(NO_RECORDING);
  const [autoStart, setAutoStart] = useState(false);
  const [alert, setAlertState] = useState<ActiveAlert | null>(null);
  const [access, setAccess] = useState<LocationAccess>('ask');
  const outletsNow = useRef(NO_OUTLETS);
  const recordNow = useRef(NO_RECORDING);
  const alertNow = useRef<ActiveAlert | null>(null);
  const bestPlace = useRef<() => Place | null>(() => null);
  const latestPlace = useRef<Place | null>(null);
  const texting = useRef(false);

  const setAlert = (next: ActiveAlert | null) => {
    alertNow.current = next;
    setAlertState(next);
    return saveAlert(next);
  };

  const currentPlace = (): Place | null => {
    const found = bestPlace.current();
    const followed = latestPlace.current;
    return found && followed ? (found.at > followed.at ? found : followed) : (found ?? followed);
  };

  // Pick up where we left off, even if the phone closed Beacon during an alert.
  useEffect(() => {
    (async () => {
      const [savedPeople, savedOutlets, savedRecord, savedAlert, savedAccess, savedAuto] = await Promise.all([
        loadPeople(), loadOutlets(), loadRecord(), loadAlert(), locationAccess(), loadAutoStart(),
      ]);
      recordNow.current = savedRecord;
      setRecord(savedRecord);
      outletsNow.current = savedOutlets;
      setOutlets(savedOutlets);
      setPeople(savedPeople);
      setAccess(savedAccess);
      if (savedAlert) {
        setAlert(savedAlert.result === 'opening' ? { ...savedAlert, result: 'unknown' } : savedAlert);
        bestPlace.current = startLocating();
        if (savedRecord.sound && !savedAlert.stopped) startSound(savedAlert.startedAt);
      }
      setAutoStart(savedAuto);
      setLoaded(true);
      if (savedAuto && !savedAlert && savedPeople.length) startCountdown();
    })();
  }, []);

  // Follow the phone and write down each location for as long as the alert is on.
  const startedAt = alert?.startedAt;
  useEffect(() => {
    if (!startedAt) return;
    return followPlace((place) => {
      latestPlace.current = place;
      logPlace(startedAt, place);
    });
  }, [startedAt]);

  // A phone call can stop the sound recording. Start it again when Beacon is back on screen.
  const wantsSound = !!alert && !alert.stopped && record.sound;
  useEffect(() => {
    if (!wantsSound || !startedAt) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') startSound(startedAt);
    });
    return () => sub.remove();
  }, [wantsSound, startedAt]);

  // Location can be switched on or off in Settings while Beacon is in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'active') setAccess(await locationAccess());
    });
    return () => sub.remove();
  }, []);

  // Start from Siri, or from just opening Beacon if the person chose that.
  const startByVoice = useRef(() => {});
  startByVoice.current = () => {
    if (alertNow.current || screen === 'countdown') return;
    if (people.length) startCountdown();
    else setScreen('people');
  };
  useEffect(() => (loaded ? onVoiceStart(() => startByVoice.current()) : undefined), [loaded]);
  useEffect(() => {
    if (!loaded || !autoStart) return;
    let away = false;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') away = true;
      if (state !== 'active' || !away) return;
      away = false;
      if (screen === 'home' && people.length) startByVoice.current();
    });
    return () => sub.remove();
  }, [loaded, autoStart, screen, people.length]);

  // The Android back button goes home, and cancels the countdown.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (alertNow.current || screen === 'home') return false;
      setScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  const text = async () => {
    const current = alertNow.current;
    if (!current || texting.current) return;
    texting.current = true;
    const place = currentPlace();
    const result = await openText(people, helpText(place, Date.now(), showTime(Date.now())));
    texting.current = false;
    if (alertNow.current?.startedAt === current.startedAt) {
      setAlert({ ...alertNow.current, result: mergeResult(alertNow.current.result, result) });
    }
  };

  const startCountdown = () => {
    latestPlace.current = null;
    bestPlace.current = startLocating();
    setScreen('countdown');
  };

  const countdownDone = async () => {
    setScreen('home');
    // Saved before the text opens, because Android may close Beacon while Messages is on screen.
    const now = Date.now();
    beginEvidence(now);
    await setAlert({ startedAt: now, result: 'opening' });
    // Android only lets sound carry on behind the text app if it started first. Never wait long for it.
    if (record.sound) await Promise.race([startSound(now), new Promise((go) => setTimeout(go, 1500))]);
    await text();
  };

  const safe = async (tellThem: boolean) => {
    // If they close the "I'm safe" text without sending it, Beacon stays on.
    if (tellThem && (await openText(people, SAFE_TEXT)) === 'cancelled') return;
    await Promise.all([stopSound(), stopVideo()]);
    await setAlert(null);
  };

  const keepPeople = async (next: Person[]) => {
    try {
      await savePeople(next);
      setPeople(next);
      return true;
    } catch {
      return false;
    }
  };

  // Changes are made to the newest copy, so two quick taps can't undo each other.
  const keepOutlets = async (change: (now: OutletSettings) => OutletSettings) => {
    const next = change(outletsNow.current);
    outletsNow.current = next;
    setOutlets(next);
    try {
      await saveOutlets(next);
      return true;
    } catch {
      return false;
    }
  };

  const keepRecord = async (change: (now: RecordSettings) => RecordSettings) => {
    const next = change(recordNow.current);
    recordNow.current = next;
    setRecord(next);
    try {
      await saveRecord(next);
      return true;
    } catch {
      return false;
    }
  };

  const stopRecording = async () => {
    await Promise.all([stopSound(), stopVideo()]);
    if (alertNow.current) await setAlert({ ...alertNow.current, stopped: true });
  };

  const sendSound = async () => {
    const sounds = listSaved().find((s) => s.startedAt === startedAt)?.files.filter((f) => f.kind === 'sound') ?? [];
    if (!sounds.length) return false;
    try {
      const files = sounds.map((f) => ({ uri: readable(f.uri), filename: f.name, mimeType: f.name.endsWith('.aac') ? 'audio/aac' : 'audio/mp4' }));
      return (await openText(people, 'Sound recorded by Beacon during my alert.', files)) !== 'unavailable';
    } catch {
      return false;
    }
  };

  const wordsToPost = (isPublic: boolean) => {
    const now = Date.now();
    return postText(isPublic && !outlets.publicLocation ? null : currentPlace(), now, showTime(now));
  };

  const markPosted = (id: string) => {
    const current = alertNow.current;
    if (current && !current.posted?.includes(id)) setAlert({ ...current, posted: [...(current.posted ?? []), id] });
  };

  // The app must still open if the fonts fail to load.
  if (!loaded || (!fontsReady && !fontProblem)) return <View style={{ flex: 1, backgroundColor: t.ground }} />;

  const counting = !alert && screen === 'countdown';
  return (
    <SafeAreaProvider>
      <StatusBar style={counting || !t.isDark ? 'dark' : 'light'} />
      <View style={{ flex: 1, backgroundColor: t.ground }}>
        {alert ? (
          <After people={people} alert={alert} outlets={outlets} words={wordsToPost} record={record} onStop={stopRecording} onSendSound={sendSound} onPosted={markPosted} onText={text} onSafe={safe} />
        ) : counting ? (
          <Countdown people={people} onDone={countdownDone} onCancel={() => setScreen('home')} />
        ) : screen === 'people' ? (
          <People people={people} onSave={keepPeople} onBack={() => setScreen('home')} />
        ) : screen === 'outlets' ? (
          <Outlets settings={outlets} onSave={keepOutlets} onBack={() => setScreen('home')} />
        ) : screen === 'recording' ? (
          <Recording settings={record} onSave={keepRecord} onBack={() => setScreen('home')} />
        ) : screen === 'voice' ? (
          <Voice
            autoStart={autoStart} onBack={() => setScreen('home')}
            onSave={async (on) => {
              setAutoStart(on);
              return saveAutoStart(on).then(() => true, () => false);
            }}
          />
        ) : (
          <Home
            people={people} outlets={outletNames(outlets)} record={record} access={access} onAlert={startCountdown} onPeople={() => setScreen('people')} onOutlets={() => setScreen('outlets')} onRecording={() => setScreen('recording')} onVoice={() => setScreen('voice')}
            onLocation={async () => setAccess(await turnOnLocation(access))}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}
