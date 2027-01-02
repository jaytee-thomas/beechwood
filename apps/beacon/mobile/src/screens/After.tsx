import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gpsLine, isOld, mapLink, sinceWhen, type ActiveAlert, type Person, type Place, type RecordSettings, type TextResult } from '../alert';
import type { Connection } from '../connect';
import { APPS, SAFE_POST, type OutletSettings } from '../outlets';
import { call, copy, openApp, openEmail, openShareMenu, openSite, startText } from '../phone';
import { isSoundOn } from '../sound';
import { amber, font, forest, paper, useTheme } from '../theme';
import { Where } from '../Where';
import { Button, Initial, LinkButton, Panel, Title, Words } from '../ui';
import { CLIP_SECONDS } from '../clips';
import { VideoRecorder, type VideoState } from '../VideoRecorder';

// Say only what we really know. Android never tells an app whether a text was sent.
const WHY = {
  refused: 'Your iPhone did not let Beacon text by itself this time.',
  'not set up': 'Texts without the Send button are not set up yet.',
  'did not run': 'Your shortcut did not run. Check its name, and that nothing in it is red.',
  'no answer': 'Your shortcut stopped before it finished. Check that Show Compose Sheet is off.',
};
const STATUS: Record<TextResult, { title: string; more: string }> = {
  opening: { title: 'Opening your text', more: 'Tap Send when it opens.' },
  sent: { title: 'You sent your text', more: 'No answer? Call someone now.' },
  unknown: { title: 'Did your text go out?', more: 'Check your messages, or call someone now.' },
  cancelled: { title: 'Your text was not sent', more: 'Open it again, or call someone now.' },
  auto: { title: 'Your alert went out', more: 'Beacon texted your people for you. No answer? Call someone now.' },
  own: { title: 'Your alert went out', more: 'Your shortcut sent its text. No answer? Call someone now.' },
  unavailable: { title: 'This device could not open a text', more: 'Call someone now.' },
};

export function After({ people, alert, outlets, words, record, onPosted, onText, onStop, onSendSound, onSafe, onNew, place, finding, onHurry, connections, onRetry, onHelplines, clips }: {
  people: Person[]; alert: ActiveAlert; outlets: OutletSettings; words: (isPublic: boolean) => string;
  record: RecordSettings; onStop: () => Promise<void>; onSendSound: () => Promise<boolean>;
  place: Place | null; finding: boolean; onHurry: () => void;
  connections: Connection[]; onRetry: () => void; onHelplines: () => void; onNew: () => void;
  clips: { to: string; sent: number } | null;
  onPosted: (id: string) => void; onText: () => void; onSafe: (tellThem: boolean) => void;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [ending, setEnding] = useState(false);
  const [problem, setProblem] = useState('');
  const [sound, setSound] = useState(false);
  const [video, setVideo] = useState<VideoState>('starting');
  const recording = !alert.stopped && (record.sound || record.video);
  useEffect(() => {
    if (!recording || !record.sound) return;
    const timer = setInterval(() => setSound(isSoundOn()), 1000);
    return () => clearInterval(timer);
  }, [recording, record.sound]);
  const filming = record.video && video !== 'failed' && video !== 'done';
  const recordingWords = [record.sound && sound && 'sound', record.video && video === 'on' && 'video'].filter(Boolean).join(' and ');
  const status = finding ? { title: 'Finding your exact location', more: 'Your text opens as soon as it is ready.' } : STATUS[alert.result];
  const [copied, setCopied] = useState(false);
  const since = sinceWhen(alert.startedAt, Date.now());
  const dial = async (number: string) => setProblem((await call(number)) ? '' : 'This device could not start a call.');

  const places = [
    ...(outlets.emails.length ? [{
      id: 'email', name: outlets.emails.length === 1 ? outlets.emails[0].name : `Email all ${outlets.emails.length}`, note: outlets.emails.length === 1 ? '' : 'One email to everyone.',
      open: (safe: boolean) => openEmail(outlets.emails.map((e) => e.address), safe ? 'I am safe now' : 'I need help', safe ? SAFE_POST : words(false)),
    }] : []),
    ...APPS.filter((a) => outlets.apps.includes(a.id)).map((a) => ({
      id: a.id as string, name: a.name, note: a.copies ? 'Words are copied. Paste them there.' : '',
      open: (safe: boolean) => openApp(a.id, safe ? SAFE_POST : words(a.isPublic), outlets.links[a.id]),
    })),
    ...outlets.sites.map((x) => ({ id: x.id, name: x.name, note: 'Words are copied. Paste them there.', open: (safe: boolean) => openSite(x.url, safe ? SAFE_POST : words(true)) })),
    { id: 'more', name: 'More apps', note: '', open: (safe: boolean) => openShareMenu(safe ? SAFE_POST : words(true)) },
  ];
  const accounts = connections.filter((c) => c.kind !== 'texts');
  const posted = alert.posted ?? [];
  const left = places.filter((p) => p.id !== 'more' && !posted.includes(p.id));
  const post = async (place: (typeof places)[number], safe: boolean) => {
    if (!safe) onPosted(place.id);
    setProblem((await place.open(safe)) ? '' : `This device could not open ${place.name}.`);
  };

  return (
    <View style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: edge.top + 20 }]}>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Words style={{ color: t.isDark ? t.beam : t.muted, fontFamily: font.bold }}>Beacon on since {since}</Words>
        <Title>{isOld(alert, Date.now()) ? 'An old alert is still on' : status.title}</Title>
        <Words accessibilityLiveRegion="polite" style={{ color: t.muted }}>{isOld(alert, Date.now()) ? 'This is not the home screen.' : status.more}</Words>
      </View>
      {isOld(alert, Date.now()) && (
        <Panel style={{ gap: 10, borderWidth: 2, borderColor: amber }}>
          <Words style={{ fontFamily: font.bold }}>Do you need help right now?</Words>
          <Button label="Yes, send a new alert" color={amber} ink={forest} onPress={onNew} />
          <Button label="No, go to the home screen" outline={t.outline} onPress={() => onSafe(false)} />
        </Panel>
      )}
      {alert.why && alert.result !== 'auto' && alert.result !== 'own' && !finding && (
        <Words style={{ color: t.problem, paddingHorizontal: 8 }}>Why Messages opened: {WHY[alert.why]} Fix it from the home screen after this alert.</Words>
      )}
      {finding && <Button label="Open my text now" color={amber} ink={forest} onPress={onHurry} />}
      <Panel style={{ gap: 8 }}>
        <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>You are here. Read this out if you call for help.</Words>
        <Where place={place} size={21} />
        {!finding && place && !alert.located && alert.result !== 'opening' && alert.result !== 'unavailable' && (
          <>
            <Words style={{ color: t.problem }}>Your text may not have your exact location.</Words>
            <Button label="Text my location now" color={amber} ink={forest} onPress={onText} />
          </>
        )}
        {place && (
          <Button label={copied ? 'Copied' : 'Copy my location'} height={48} size={17} outline={t.outline}
            onPress={async () => setCopied(await copy(`${gpsLine(place)}\n${mapLink(place)}`))} />
        )}
      </Panel>
      {recording && (
        <Panel style={styles.recording}>
          {filming && <View style={styles.film}><VideoRecorder startedAt={alert.startedAt} secondsPerClip={clips ? CLIP_SECONDS.video : undefined} onState={setVideo} /></View>}
          <View style={{ flex: 1 }}>
            <Words accessibilityLiveRegion="polite" style={{ fontFamily: font.bold, color: recordingWords ? t.ink : t.problem }}>
              {recordingWords ? `Recording ${recordingWords}` : 'Not recording right now'}
            </Words>
            <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>
              {recordingWords ? clips ? `Sending to ${clips.to} as it records. ${clips.sent} sent so far.` : 'Saved on this phone.' : record.video && video === 'done' ? 'Video is saved.' : record.video && video === 'failed' ? 'The camera could not start.' : 'Starting.'}
            </Words>
          </View>
          <Button label="Stop" name="Stop recording" height={48} size={17} outline={t.outline} onPress={onStop} />
        </Panel>
      )}
      {alert.stopped && (record.sound || record.video) && (
        <Panel style={{ gap: 10 }}>
          <Words style={{ fontFamily: font.bold }}>Your recording is saved</Words>
          {record.sound && <Button label="Text the sound to your people" height={52} outline={t.outline} onPress={async () => setProblem((await onSendSound()) ? '' : 'This device could not attach the sound. Open Recording from the home screen to share it.')} />}
          {clips && <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{clips.sent} clips sent to {clips.to}.</Words>}
          <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Everything from this alert is under Recording on the home screen.</Words>
        </Panel>
      )}
      {accounts.length > 0 && (
        <Panel style={{ gap: 6 }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.bold }}>Posting by itself</Words>
          {accounts.map((c) => {
            const state = alert.auto?.[c.id];
            return (
              <View key={c.id} style={{ flexDirection: 'row', gap: 12 }}>
                <Words numberOfLines={1} style={{ flex: 1 }}>{c.name}</Words>
                <Words accessibilityLiveRegion="polite" style={{ fontFamily: font.bold, color: state === 'failed' ? t.problem : t.ink }}>
                  {state === 'sent' ? 'Sent' : state === 'failed' ? 'Did not go out' : state === 'sending' ? 'Sending' : 'Waiting'}
                </Words>
              </View>
            );
          })}
          {accounts.some((c) => alert.auto?.[c.id] === 'failed') && <Button label="Try those again" height={48} size={17} outline={t.outline} onPress={onRetry} />}
        </Panel>
      )}
      {!finding && left.length > 0 && (
        <Button label={`Next: open ${left[0].name}`} hint={`${left.length} left`} color={amber} ink={forest} onPress={() => post(left[0], false)} />
      )}
      <Panel style={{ paddingVertical: 4 }}>
        {people.map((p, i) => (
          <View key={p.id} style={[styles.person, i > 0 && { borderTopWidth: 1, borderColor: t.ring }]}>
            <Initial name={p.name} size={44} />
            <View style={{ flex: 1 }}>
              <Words numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 19 }}>{p.name}</Words>
              {alert.reached?.[p.phone] && (
                <Words accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 21, color: alert.reached[p.phone] === 'failed' ? t.problem : t.muted }}>
                  {{ sent: 'Text on its way', delivered: 'Text delivered', failed: 'Text did not reach them' }[alert.reached[p.phone]]}
                </Words>
              )}
            </View>
            <Button label="Call" name={`Call ${p.name}`} height={48} size={17} color={t.isDark ? paper : forest} ink={t.isDark ? forest : paper} style={{ minWidth: 84 }} onPress={() => dial(p.phone)} />
          </View>
        ))}
        {outlets.numbers.map((n) => (
          <View key={n.id} style={[styles.person, { borderTopWidth: 1, borderColor: t.ring }]}>
            <Initial name={n.name} size={44} />
            <Words numberOfLines={2} style={{ flex: 1, fontFamily: font.bold, fontSize: 19 }}>{n.name}</Words>
            <Button label="Call" name={`Call ${n.name}`} height={48} size={17} outline={t.outline} style={{ minWidth: 84 }} onPress={() => dial(n.phone)} />
          </View>
        ))}
      </Panel>
      {!finding && alert.result !== 'unavailable' && <Button label="Open my text again" outline={t.outline} onPress={onText} />}
      {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, textAlign: 'center' }}>{problem}</Words>}
      <Panel style={{ paddingVertical: 4 }}>
        <Words accessibilityRole="header" style={{ fontFamily: font.bold, marginTop: 12, marginBottom: 4 }}>Tell more people</Words>
        {places.map((p, i) => (
          <View key={p.id} style={[styles.person, i > 0 && { borderTopWidth: 1, borderColor: t.ring }]}>
            <View style={{ flex: 1 }}>
              <Words numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 19 }}>{p.name}</Words>
              {!!p.note && <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{p.note}</Words>}
            </View>
            <Button label={posted.includes(p.id) ? 'Open again' : 'Open'} name={`Open ${p.name}`} height={48} size={17} outline={t.outline} style={{ minWidth: 84 }} onPress={() => post(p, false)} />
          </View>
        ))}
      </Panel>
    </ScrollView>
    <View style={[styles.bottom, { paddingBottom: edge.bottom + 16, borderColor: t.ring }]}>
      {ending ? (
        <Panel style={{ gap: 12 }}>
          <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Tell your people you're safe?</Words>
          {places.some((p) => posted.includes(p.id)) && (
            <>
              <Words style={{ color: t.muted, fontSize: 16 }}>First, update the places you opened:</Words>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {places.filter((p) => posted.includes(p.id)).map((p) => (
                  <Button key={p.id} label={p.name} name={`Post that you are safe: ${p.name}`} height={48} size={16} outline={t.outline} onPress={() => post(p, true)} />
                ))}
              </View>
            </>
          )}
          <Button label="Text them I'm safe" color="#7FD858" ink={forest} onPress={() => { setEnding(false); onSafe(true); }} />
          <Button label="End without a text" outline={t.outline} onPress={() => onSafe(false)} />
          <Button label="Keep Beacon on" height={48} onPress={() => setEnding(false)} />
        </Panel>
      ) : (
        <>
          <Words style={{ color: t.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' }}>
            {'Beacon does not contact 911.\nIf you are in danger, call 911 first.'}
          </Words>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, marginVertical: -8 }}>
            <LinkButton label="Can't talk? Text 911" onPress={async () => setProblem((await startText('911')) ? '' : 'This device could not open a text.')} />
            <LinkButton label="Help lines" onPress={onHelplines} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button label="Call 911" height={76} size={21} color="#C9321A" ink="#FFFFFF" style={{ flex: 1 }} onPress={() => dial('911')} />
            <Button label="I'm safe" height={76} size={21} color="#7FD858" ink={forest} style={{ flex: 1 }} onPress={() => setEnding(true)} />
          </View>
        </>
      )}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 20, gap: 18 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, gap: 12, borderTopWidth: 1 },
  recording: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  film: { width: 72, height: 96, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68 },
});
