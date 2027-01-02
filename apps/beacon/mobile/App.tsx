import { Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold, useFonts } from '@expo-google-fonts/archivo';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NO_ME, NO_RECORDING, SAFE_TEXT, betterPlace, helpText, isExact, isOld, mergeResult, metersApart, whereLines, showTime, type ActiveAlert, type Me, type Person, type Place, type RecordSettings } from './src/alert';
import { beginEvidence, listSaved, onCollected, removeAllSaved, logPlace, readable } from './src/evidence';
import { NO_OUTLETS, SAFE_POST, outletNames, postText, type OutletSettings } from './src/outlets';
import { findAddress, followPlace, locationAccess, openText, turnOnLocation, type LocationAccess } from './src/phone';
import { After } from './src/screens/After';
import { sendHard, serviceOf, type Connection, type SendState } from './src/connect';
import { CLIP_SECONDS, takesClips } from './src/clips';
import { Connect } from './src/screens/Connect';
import { Countdown } from './src/screens/Countdown';
import { Helplines } from './src/screens/Helplines';
import { Home } from './src/screens/Home';
import { AutoText } from './src/screens/AutoText';
import { allowedTexts, askToText, forgetSiri, keepPlaceForSiri, lastSiriSend, prepareSiri, sendDirect } from './src/direct';
import { Numbers } from './src/screens/Numbers';
import { Outlets } from './src/screens/Outlets';
import { People } from './src/screens/People';
import { Recording } from './src/screens/Recording';
import { Privacy } from './src/screens/Privacy';
import { Ready } from './src/screens/Ready';
import { Setup } from './src/screens/Setup';
import { Steps } from './src/screens/Steps';
import { You } from './src/screens/You';
import { checkTexts, fromBeacon, sendAll, spokenWords, type Reached, type ServerAnswer } from './src/texter';
import { canUseShortcut, isOurOwnStart, runShortcut } from './src/shortcut';
import { OLD_SHORTCUT, missingFrom, type SavedShortcut } from './src/shortcutLink';
import { startSound, stopSound } from './src/sound';
import { Voice } from './src/screens/Voice';
import { eraseSettings, loadAlert, loadAutoStart, loadMe, loadSetupDone, loadShortcut, saveMe, saveSetupDone, loadOutlets, loadPeople, loadRecord, saveAlert, saveAutoStart, saveOutlets, savePeople, saveRecord } from './src/storage';
import { sendClips } from './src/upload';
import { useTheme } from './src/theme';
import { addConnection, loadConnections, removeConnection } from './src/vault';
import { onTextSent, onVoiceStart, sharePeople, usedOurPeople } from './src/voice';
import { stopVideo } from './src/VideoRecorder';

type Screen = 'home' | 'people' | 'outlets' | 'recording' | 'voice' | 'connect' | 'helplines' | 'numbers' | 'you' | 'noTap' | 'privacy' | 'countdown';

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
  const [me, setMe] = useState<Me>(NO_ME);
  const meNow = useRef<Me>(NO_ME);
  const [shortcut, setShortcut] = useState<SavedShortcut | null>(null);
  const shortcutNow = useRef<SavedShortcut | null>(null);
  // The phone numbers Beacon may text by itself.
  const [allowed, setAllowed] = useState<string[]>([]);
  const [setupDone, setSetupDone] = useState(true);
  const [step, setStep] = useState(0); // 0 means setup isn't open
  const [connections, setConnections] = useState<Connection[]>([]);
  const connectionsNow = useRef<Connection[]>([]);
  const outletsNow = useRef(NO_OUTLETS);
  const recordNow = useRef(NO_RECORDING);
  const alertNow = useRef<ActiveAlert | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [finding, setFinding] = useState(false);
  const bestPlace = useRef<Place | null>(null);
  const address = useRef<{ place: Place; words: string } | null>(null);
  const lookedUpAt = useRef(0);
  const hurry = useRef(false);
  const texting = useRef(false);

  const setAlert = (next: ActiveAlert | null) => {
    alertNow.current = next;
    setAlertState(next);
    return saveAlert(next);
  };

  const currentPlace = (): Place | null => {
    const place = bestPlace.current;
    const near = address.current;
    return place && near && metersApart(place, near.place) < 40 ? { ...place, address: near.words } : place;
  };

  // Follow the phone whenever Beacon is open, so the exact location is ready before it is needed.
  const canLocate = access === 'on' || access === 'approx';
  useEffect(() => {
    if (!canLocate) return;
    return followPlace((next) => {
      const best = betterPlace(bestPlace.current, next);
      if (alertNow.current) logPlace(alertNow.current.startedAt, next);
      if (best === bestPlace.current) return;
      bestPlace.current = best;
      keepPlaceForSiri(best);
      setPlace(currentPlace());
      tellThemWeMoved.current();
      // Look up the street address again after moving, but not too often.
      const now = Date.now();
      if (now - lookedUpAt.current < 10_000 || (address.current && metersApart(address.current.place, best) < 20)) return;
      lookedUpAt.current = now;
      findAddress(best).then((words) => {
        if (!words) return;
        address.current = { place: best, words };
        setPlace(currentPlace());
      });
    });
  }, [canLocate]);

  // The location is the most important part, so ask for it as soon as there is someone to send it to.
  const asked = useRef<Promise<void> | null>(null);
  const askForLocation = () => (asked.current ??= turnOnLocation('ask').then(setAccess));
  const mustAsk = loaded && step !== 1 && people.length > 0 && access === 'ask';
  useEffect(() => {
    if (mustAsk) askForLocation();
  }, [mustAsk]);

  /** Waits for an exact location, but never holds up a call for help for long. */
  const waitForPlace = async () => {
    const began = Date.now();
    hurry.current = false;
    while (!hurry.current && !isExact(bestPlace.current, Date.now())) {
      const waited = Date.now() - began;
      const state = await locationAccess();
      if (state === 'blocked' || state === 'off' || waited > (bestPlace.current ? 6000 : 15000)) break;
      if (state === 'approx' && bestPlace.current) break; // it can't get any better
      await new Promise((go) => setTimeout(go, 250));
    }
  };

  // Pick up where we left off, even if the phone closed Beacon during an alert.
  useEffect(() => {
    (async () => {
      const [savedPeople, savedOutlets, savedRecord, savedAlert, savedAccess, savedAuto, savedConnections, savedMe, savedSetup, savedShortcut] = await Promise.all([
        loadPeople(), loadOutlets(), loadRecord(), loadAlert(), locationAccess(), loadAutoStart(), loadConnections(), loadMe(), loadSetupDone(), loadShortcut(),
      ]);
      recordNow.current = savedRecord;
      setRecord(savedRecord);
      outletsNow.current = savedOutlets;
      setOutlets(savedOutlets);
      setPeople(savedPeople);
      setAccess(savedAccess);
      connectionsNow.current = savedConnections;
      setConnections(savedConnections);
      shortcutNow.current = canUseShortcut ? savedShortcut : null;
      setShortcut(shortcutNow.current);
      meNow.current = savedMe;
      setMe(savedMe);
      setSetupDone(savedSetup);
      if (!savedPeople.length) setStep(1);
      if (savedAlert) {
        // Anything that was mid-way when the phone closed Beacon may not have gone out.
        const auto = Object.fromEntries(Object.entries(savedAlert.auto ?? {}).map(([id, s]) => [id, s === 'sending' ? 'failed' as const : s]));
        setAlert({ ...savedAlert, auto, result: savedAlert.result === 'opening' ? 'unknown' : savedAlert.result });
        if (savedRecord.sound && !savedAlert.stopped) startSound(savedAlert.startedAt, soundSeconds());
      }
      setAutoStart(savedAuto);
      setLoaded(true);
      // A shortcut step can wake Beacon behind the scenes. That is not someone opening it.
      if (savedAuto && !savedAlert && savedPeople.length && AppState.currentState !== 'background') startCountdown();
    })();
  }, []);

  const startedAt = alert?.startedAt;
  // A phone call can stop the sound recording. Start it again when Beacon is back on screen.
  const clipAccounts = () => (recordNow.current.send ? connectionsNow.current.filter(takesClips) : []);
  const soundSeconds = () => (clipAccounts().length ? CLIP_SECONDS.sound : 60);
  const [clipsSent, setClipsSent] = useState(0);
  // Each finished clip leaves the phone right away, even after the alert ends.
  useEffect(() => onCollected((alertId) => { sendClips(alertId, clipAccounts(), setClipsSent); }), []);

  const wantsSound = !!alert && !alert.stopped && record.sound;
  useEffect(() => {
    if (!wantsSound || !startedAt) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') startSound(startedAt, soundSeconds());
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
    if (isOurOwnStart() || screen === 'countdown') return;
    // Asking for help again must never be ignored, so an old alert gives way and a recent one sends again.
    if (alertNow.current) {
      if (isOld(alertNow.current, Date.now())) newAlert();
      else text();
      return;
    }
    if (people.length) startCountdown();
    else setScreen('people');
  };
  useEffect(() => (loaded ? onVoiceStart(() => startByVoice.current()) : undefined), [loaded]);
  useEffect(() => {
    if (!loaded) return;
    sharePeople(people.map((p) => p.phone));
    allowedTexts(people.map((p) => p.phone)).then(setAllowed);
  }, [loaded, people]);
  useEffect(() => { if (loaded) prepareSiri(me); }, [loaded, me]);
  // Started from the person's own shortcut. Their text is already out, so record and post with no countdown.
  const startAfterText = useRef(() => {});
  startAfterText.current = async () => {
    if (isOurOwnStart()) return;
    const current = alertNow.current;
    if (current && !isOld(current, Date.now())) return setAlert({ ...current, result: 'own', located: true, why: undefined });
    if (current) await safe(false);
    await countdownDone(true);
  };
  useEffect(() => (loaded ? onTextSent(() => startAfterText.current()) : undefined), [loaded]);
  useEffect(() => {
    if (!loaded || !autoStart) return;
    let away = AppState.currentState === 'background';
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') away = true;
      if (state !== 'active' || !away) return;
      away = false;
      if (screen === 'home' && !alertNow.current && people.length) startByVoice.current();
    });
    return () => sub.remove();
  }, [loaded, autoStart, screen, people.length]);

  // The Android back button goes home, and cancels the countdown.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 1 && !alertNow.current && screen !== 'countdown') {
        setStep(step === 2 && people.length ? 0 : step - 1);
        return true;
      }
      if (screen === 'home' || (alertNow.current && screen !== 'helplines')) return false;
      setScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [screen, step, people.length]);

  /** sent: the person's own shortcut already texted, so only people missing from it still need one. */
  const text = async (sent = false) => {
    const current = alertNow.current;
    if (!current || texting.current) return;
    texting.current = true;
    setFinding(!sent);
    await waitForPlace();
    setFinding(false);
    // Connected accounts go out now, while the text waits for a tap on Send.
    if (alertNow.current?.startedAt === current.startedAt && !alertNow.current.auto) postByItself();
    // They may have tapped I'm safe while we were looking.
    if (alertNow.current?.startedAt !== current.startedAt) {
      texting.current = false;
      return;
    }
    const now = Date.now();
    const here = currentPlace();
    const words = helpText(here, now, showTime(now), meNow.current);
    // The server texts, calls and emails with no tap. Messages opens only for anyone it couldn't reach.
    const texter = connectionsNow.current.find((c) => c.kind === 'texts');
    const mine = shortcutNow.current;
    const bySiri = sent ? lastSiriSend(2 * 60_000) : null;
    let waiting = !sent ? people : bySiri ? people.filter((p) => !bySiri.to.includes(p.phone)) : mine && !usedOurPeople() ? missingFrom(mine, people) : [];
    if (texter && !sent && !current.reached) {
      const answer = await sendAll(texter.values, {
        people: people.map((p) => p.phone), emails: outletsNow.current.emails.map((e) => e.address), subject: 'I need help',
        text: fromBeacon(meNow.current, words), spoken: spokenWords(here, meNow.current),
      });
      waiting = people.filter((p) => !answer?.texts.some((x) => x.ok && x.phone === p.phone));
      if (answer) noteServer(current.startedAt, texter, answer);
    }
    // Beacon texts everyone it may text, with no tap. Checked again now, because it can be changed in Settings.
    const may = sent ? [] : await allowedTexts(waiting.map((p) => p.phone));
    if (may.length) {
      const went = await sendDirect(words, may);
      waiting = waiting.filter((p) => went[p.phone] !== 'sent');
    }
    // Next best: a shortcut made with an earlier version, which also needs no tap.
    let why: ActiveAlert['why'];
    if (waiting.length && canUseShortcut && !sent) {
      const saved = shortcutNow.current;
      const went = saved ? await runShortcut(saved.name, words) : null;
      if (saved && went === 'sent') waiting = usedOurPeople() ? [] : missingFrom(saved, waiting);
      else why = !went ? may.length ? 'refused' : 'not set up' : went === 'failed' ? 'did not run' : 'no answer';
      if (waiting.length && alertNow.current?.startedAt === current.startedAt) await setAlert({ ...alertNow.current, why });
    }
    const result = waiting.length ? await openText(waiting, words) : sent ? 'own' : 'auto';
    texting.current = false;
    if (alertNow.current?.startedAt === current.startedAt) {
      setAlert({ ...alertNow.current, result: mergeResult(alertNow.current.result, result), located: alertNow.current.located || (isExact(here, now) && result !== 'cancelled') });
    }
  };

  const askForTexts = async () => {
    const { allowed: now, problem } = await askToText(people.map((p) => p.phone));
    setAllowed(now);
    return problem;
  };

  /** Shows who was reached, and keeps checking for a minute until each text is delivered. */
  const noteServer = (alertId: number, texter: Connection, answer: ServerAnswer) => {
    const note = (reached: Record<string, Reached>, more: Partial<ActiveAlert> = {}) => {
      const a = alertNow.current;
      if (a?.startedAt === alertId) setAlert({ ...a, ...more, reached: { ...a.reached, ...reached } });
    };
    note(
      Object.fromEntries(answer.texts.map((x) => [x.phone, x.ok ? 'sent' as const : 'failed' as const])),
      answer.email?.ok ? { posted: [...(alertNow.current?.posted ?? []), 'email'] } : {},
    );
    for (const wait of [4000, 12_000, 30_000, 60_000]) {
      setTimeout(async () => {
        if (alertNow.current?.startedAt === alertId) note(await checkTexts(texter.values, answer.texts));
      }, wait);
    }
  };
  /** A later message, such as a new location or "I am safe". Gives back whether everyone's text was accepted. */
  const followUp = async (subject: string, words: string) => {
    const texter = connectionsNow.current.find((c) => c.kind === 'texts');
    if (!texter || !alertNow.current?.reached) return false;
    const answer = await sendAll(texter.values, {
      people: people.map((p) => p.phone), emails: outletsNow.current.emails.map((e) => e.address), subject, text: fromBeacon(meNow.current, words), spoken: '',
    });
    return !!answer?.texts.every((x) => x.ok);
  };

  const lastTold = useRef<{ place: Place | null; at: number } | null>(null);
  /** Sends to every connected account at the same time, with no taps. */
  const postByItself = (only?: string[]) => {
    const current = alertNow.current;
    if (!current) return;
    const now = Date.now();
    const here = currentPlace();
    lastTold.current = { place: here, at: now };
    const mark = (id: string, state: SendState) => {
      const a = alertNow.current;
      if (a?.startedAt === current.startedAt) setAlert({ ...a, auto: { ...a.auto, [id]: state } });
    };
    for (const c of connectionsNow.current) {
      if (c.kind === 'texts') continue;
      if (only && !only.includes(c.id)) continue;
      const shown = serviceOf(c.kind).isPublic && !outletsNow.current.publicLocation ? null : here;
      mark(c.id, 'sending');
      sendHard(c, { title: 'I need help', words: serviceOf(c.kind).isPublic ? postText(shown, now, showTime(now), meNow.current) : helpText(shown, now, showTime(now), meNow.current), place: shown, urgent: true }).then((ok) => mark(c.id, ok ? 'sent' : 'failed'));
    }
  };
  // Connected accounts get the new location by themselves: once it becomes exact, and then
  // every 5 minutes at most while the person keeps moving.
  const tellThemWeMoved = useRef(() => {});
  tellThemWeMoved.current = () => {
    const told = lastTold.current;
    const here = currentPlace();
    const now = Date.now();
    if (!alertNow.current || !told || !here || !isExact(here, now)) return;
    const better = !isExact(told.place, told.place?.at ?? 0);
    const moved = !!told.place && metersApart(told.place, here) > 150 && now - told.at > 5 * 60_000;
    if (!better && !moved) return;
    lastTold.current = { place: here, at: now };
    followUp('My location now', `I still need help. ${whereLines(here, now)}\nSent ${showTime(now)}.`);
    for (const c of connectionsNow.current) {
      if (c.kind === 'texts' || (serviceOf(c.kind).isPublic && !outletsNow.current.publicLocation)) continue;
      sendHard(c, { title: 'My location now', words: `I still need help. ${whereLines(here, now, false)}\nPosted ${showTime(now)}.`, place: here, urgent: true });
    }
  };

  const startCountdown = () => {
    if (access === 'ask') askForLocation();
    setScreen('countdown');
  };

  /** Ends an old alert quietly and starts again. */
  const newAlert = async () => {
    await safe(false);
    startCountdown();
  };

  const countdownDone = async (sent = false) => {
    setScreen('home');
    // Saved before the text opens, because Android may close Beacon while Messages is on screen.
    const now = Date.now();
    beginEvidence(now);
    setClipsSent(0);
    await setAlert(sent ? { startedAt: now, result: 'own', located: true } : { startedAt: now, result: 'opening' });
    // Android only lets sound carry on behind the text app if it started first. Never wait long for it.
    if (record.sound) await Promise.race([startSound(now, soundSeconds()), new Promise((go) => setTimeout(go, 1500))]);
    await text(sent);
  };

  // Only the first version of the shortcut can carry this. The newer one always adds "I need help".
  const safeByShortcut = async () => shortcutNow.current?.name === OLD_SHORTCUT && (await runShortcut(OLD_SHORTCUT, SAFE_TEXT)) === 'sent';

  const safe = async (tellThem: boolean) => {
    // If they close the "I'm safe" text without sending it, Beacon stays on.
    if (tellThem && !(await followUp('I am safe now', SAFE_TEXT)) && !(await safeByShortcut()) && (await openText(people, SAFE_TEXT)) === 'cancelled') return;
    if (tellThem) {
      const reached = alertNow.current?.auto ?? {};
      for (const c of connectionsNow.current) {
        if (reached[c.id]) sendHard(c, { title: 'I am safe now', words: SAFE_POST, place: null, urgent: false });
      }
    }
    lastTold.current = null;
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

  const eraseAll = async () => {
    try {
      for (const c of connectionsNow.current) await removeConnection(c.id);
      removeAllSaved();
      await eraseSettings();
      forgetSiri();
    } catch {
      return false;
    }
    // Start over, as if Beacon was just installed. New settings objects, so nothing old is left behind.
    connectionsNow.current = [];
    setConnections([]);
    outletsNow.current = await loadOutlets();
    setOutlets(outletsNow.current);
    recordNow.current = NO_RECORDING;
    setRecord(NO_RECORDING);
    shortcutNow.current = null;
    setShortcut(null);
    meNow.current = NO_ME;
    setMe(NO_ME);
    setPeople([]);
    setAutoStart(false);
    setSetupDone(false);
    setScreen('home');
    setStep(1);
    return true;
  };

  const keepMe = async (next: Me) => {
    meNow.current = next;
    setMe(next);
    return saveMe(next).then(() => true, () => false);
  };

  const STEPS = canUseShortcut ? 8 : 7;
  const nextStep = () => {
    if (step < STEPS) return setStep(step + 1);
    saveSetupDone();
    setSetupDone(true);
    setStep(0);
    setScreen('home');
  };

  const keepConnection = async (next: Connection) => {
    try {
      await addConnection(next);
      connectionsNow.current = [...connectionsNow.current, next];
      setConnections(connectionsNow.current);
      return true;
    } catch {
      return false;
    }
  };
  const dropConnection = async (id: string) => {
    try {
      await removeConnection(id);
      connectionsNow.current = connectionsNow.current.filter((c) => c.id !== id);
      setConnections(connectionsNow.current);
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
    if (!isPublic) return helpText(currentPlace(), now, showTime(now), meNow.current);
    return postText(outlets.publicLocation ? currentPlace() : null, now, showTime(now), meNow.current);
  };

  const markPosted = (id: string) => {
    const current = alertNow.current;
    if (current && !current.posted?.includes(id)) setAlert({ ...current, posted: [...(current.posted ?? []), id] });
  };

  // The app must still open if the fonts fail to load.
  if (!loaded || (!fontsReady && !fontProblem)) return <View style={{ flex: 1, backgroundColor: t.ground }} />;

  const byServer = connections.some((c) => c.kind === 'texts');
  const notAllowed = people.filter((p) => !allowed.includes(p.phone));
  const sendsItself = byServer || !!shortcut || (people.length > 0 && !notAllowed.length);
  const rest = canUseShortcut ? step - 1 : step; // the steps after the iPhone-only one
  const accountNames = connections.filter((c) => c.kind !== 'texts').map((c) => c.name);
  const clipsTo = connections.filter(takesClips).map((c) => c.name).join(' and ');
  const counting = !alert && screen === 'countdown';
  return (
    <SafeAreaProvider>
      <StatusBar style={counting || !t.isDark ? 'dark' : 'light'} />
      <View style={{ flex: 1, backgroundColor: t.ground }}>
        {alert ? (
          <After people={people} alert={alert} outlets={outlets} words={wordsToPost} record={record} onStop={stopRecording} onSendSound={sendSound} onPosted={markPosted} onText={() => text()} place={place} finding={finding} onHurry={() => { hurry.current = true; }} connections={connections} onRetry={() => postByItself(Object.keys(alert.auto ?? {}).filter((id) => alert.auto?.[id] === 'failed'))} onHelplines={() => setScreen('helplines')} onSafe={safe} onNew={newAlert} clips={record.send && clipsTo ? { to: clipsTo, sent: clipsSent } : null} />
        ) : counting ? (
          <Countdown people={people} auto={accountNames} sendsItself={sendsItself} place={place} onDone={() => countdownDone()} onCancel={() => setScreen('home')} />
        ) : step === 1 ? (
          <Setup onLocation={askForLocation} onRecord={keepRecord} onDone={nextStep} />
        ) : step > 1 ? (
          <Steps step={step} of={STEPS} next={step === STEPS ? 'Done' : step === 3 && !people.length ? null : 'Next'} onNext={nextStep} onBack={() => (step === 2 && people.length ? setStep(0) : setStep(step - 1))}>
            {step === 2 ? <You me={me} onSave={keepMe} onBack={() => {}} inSetup />
              : step === 3 ? <People people={people} sendsItself={sendsItself} onSave={keepPeople} onBack={() => {}} inSetup />
              : canUseShortcut && step === 4 ? <AutoText people={people} allowed={allowed} onAsk={askForTexts} onBack={() => {}} inSetup />
              : rest === 4 ? <Numbers settings={outlets} onSave={keepOutlets} onBack={() => {}} inSetup />
              : rest === 5 ? <Connect connections={connections} onAdd={keepConnection} onRemove={dropConnection} people={people} me={me} onBack={() => {}} inSetup />
              : rest === 6 ? <Outlets settings={outlets} onSave={keepOutlets} onBack={() => {}} inSetup />
              : <Ready people={people} connected={accountNames} clipsTo={clipsTo} byServer={byServer} byShortcut={sendsItself && !byServer} outlets={outlets} record={record} access={access} words={wordsToPost(false)} />}
          </Steps>
        ) : screen === 'noTap' ? (
          <AutoText people={people} allowed={allowed} onAsk={askForTexts} onBack={() => setScreen('home')} />
        ) : screen === 'privacy' ? (
          <Privacy onErase={eraseAll} onBack={() => setScreen('home')} />
        ) : screen === 'numbers' ? (
          <Numbers settings={outlets} onSave={keepOutlets} onBack={() => setScreen('home')} />
        ) : screen === 'you' ? (
          <You me={me} onSave={keepMe} onBack={() => setScreen('home')} />
        ) : screen === 'people' ? (
          <People people={people} sendsItself={sendsItself} onSave={keepPeople} onBack={() => setScreen('home')} />
        ) : screen === 'outlets' ? (
          <Outlets settings={outlets} onSave={keepOutlets} onBack={() => setScreen('home')} />
        ) : screen === 'recording' ? (
          <Recording clipsTo={clipsTo} settings={record} onSave={keepRecord} onBack={() => setScreen('home')} />
        ) : screen === 'helplines' ? (
          <Helplines onBack={() => setScreen('home')} />
        ) : screen === 'connect' ? (
          <Connect connections={connections} onAdd={keepConnection} onRemove={dropConnection} people={people} me={me} onBack={() => setScreen('home')} />
        ) : screen === 'voice' ? (
          <Voice sendsItself={sendsItself} onNoTap={canUseShortcut ? () => setScreen('noTap') : null}
            autoStart={autoStart} onBack={() => setScreen('home')}
            onSave={async (on) => {
              setAutoStart(on);
              return saveAutoStart(on).then(() => true, () => false);
            }}
          />
        ) : (
          <Home
            onPrivacy={() => setScreen('privacy')}
            people={people} outlets={outletNames(outlets)} record={record} access={access} place={place} connected={connections.map((c) => c.name)} sendsItself={sendsItself} onNoTap={canUseShortcut ? () => setScreen('noTap') : null} notInShortcut={allowed.length ? notAllowed : []} onConnect={() => setScreen('connect')} numbers={outlets.numbers.map((n) => n.name)} onNumbers={() => setScreen('numbers')} onYou={() => setScreen('you')} onSetup={setupDone ? null : () => setStep(2)} onHelplines={() => setScreen('helplines')} onAlert={startCountdown} onPeople={() => setScreen('people')} onOutlets={() => setScreen('outlets')} onRecording={() => setScreen('recording')} onVoice={() => setScreen('voice')}
            onLocation={async () => setAccess(await turnOnLocation(access))}
          />
        )}
        {/* Help lines sit on top during an alert, so the camera underneath keeps recording. */}
        {alert && screen === 'helplines' && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.ground }]}><Helplines onBack={() => setScreen('home')} /></View>
        )}
      </View>
    </SafeAreaProvider>
  );
}
