import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RecordSettings } from '../alert';
import { listSaved, removeSaved, type Saved } from '../evidence';
import { askForSound } from '../sound';
import { font, useTheme } from '../theme';
import { Button, LinkButton, Panel, Switcher, Title, Words } from '../ui';
import { VIDEO_MINUTES, askForVideo } from '../VideoRecorder';

const LABEL = { sound: 'Sound', video: 'Video', locations: 'List of locations' };
const showSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

export function Recording({ settings, clipsTo, onSave, onBack }: {
  clipsTo: string;
  settings: RecordSettings; onSave: (change: (now: RecordSettings) => RecordSettings) => Promise<boolean>; onBack: () => void;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [saved, setSaved] = useState<Saved[]>(listSaved);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [blocked, setBlocked] = useState(false);

  const flip = async (what: 'sound' | 'video', on: boolean) => {
    setBlocked(false);
    setProblem('');
    if (on && !(await (what === 'sound' ? askForSound() : askForVideo()))) {
      setBlocked(true);
      return setProblem(`Beacon isn't allowed to use the ${what === 'sound' ? 'microphone' : 'camera'}. You can allow it in Settings.`);
    }
    if (!(await onSave((now) => ({ ...now, [what]: on })))) setProblem("Your phone couldn't save that. Free up some space and try again.");
  };
  const share = async (uri: string) => {
    try {
      await Sharing.shareAsync(uri);
    } catch {
      setProblem('Your phone could not share that file.');
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }]}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Recording</Title>
        <Words style={{ color: t.muted }}>Starts by itself when an alert begins, and is saved on this phone.</Words>
      </View>
      <Panel style={{ paddingVertical: 4 }}>
        <Switcher label="Record sound" on={settings.sound} onChange={(on) => flip('sound', on)}
          detail="Keeps going while you use other apps. A phone call can interrupt it." />
        <View style={{ borderTopWidth: 1, borderColor: t.ring }}>
          <Switcher label="Record video" on={settings.video} onChange={(on) => flip('video', on)}
            detail={`Films while Beacon is on screen, for up to ${VIDEO_MINUTES} minutes.`} />
        </View>
        <View style={{ borderTopWidth: 1, borderColor: t.ring }}>
          <Switcher label="Send clips while recording" on={settings.send}
            detail={clipsTo ? `Goes to ${clipsTo} every few seconds, so it is safe if someone takes your phone. Everyone there can play it.` : 'Keeps your recording safe if someone takes your phone. Connect Discord or Telegram to use it.'}
            onChange={async (on) => { if (!(await onSave((now) => ({ ...now, send: on })))) setProblem("Your phone couldn't save that. Free up some space and try again."); }} />
        </View>
      </Panel>
      {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, paddingHorizontal: 8 }}>{problem}</Words>}
      {blocked && <Button label="Open Settings" height={52} outline={t.outline} onPress={() => Linking.openSettings()} />}
      <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21, paddingHorizontal: 8 }}>
        Recording laws differ by state. Some need everyone's permission to record a private conversation.
      </Words>
      <View style={{ paddingHorizontal: 8 }}>
        <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 19 }}>Saved from alerts</Words>
        {saved.length === 0 && <Words style={{ color: t.muted, marginTop: 6 }}>Nothing yet.</Words>}
      </View>
      {saved.map((s) => (
        <Panel key={s.startedAt} style={{ gap: 4 }}>
          <Words style={{ fontFamily: font.bold }}>{new Date(s.startedAt).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</Words>
          {s.files.map((f) => (
            <View key={f.uri} style={styles.row}>
              <Words style={{ flex: 1, color: t.muted }}>{LABEL[f.kind]}, {showSize(f.size)}</Words>
              <LinkButton label="Share" name={`Share ${LABEL[f.kind]}`} onPress={() => share(f.uri)} />
            </View>
          ))}
          {deleting === s.startedAt ? (
            <View style={{ gap: 8 }}>
              <Words style={{ color: t.problem }}>Delete these for good?</Words>
              <Button label="Delete" height={48} color="#C9321A" ink="#FFFFFF" onPress={() => {
                if (!removeSaved(s.startedAt)) setProblem('Your phone could not delete that.');
                setDeleting(null);
                setSaved(listSaved());
              }} />
              <Button label="Keep them" height={48} outline={t.outline} onPress={() => setDeleting(null)} />
            </View>
          ) : (
            <Button label="Delete" name="Delete this alert's files" height={48} onPress={() => setDeleting(s.startedAt)} />
          )}
        </Panel>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
