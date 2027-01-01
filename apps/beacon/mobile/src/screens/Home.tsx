import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import app from '../../app.json';
import { joinNames, recordingLabel, type Person, type Place, type RecordSettings } from '../alert';
import type { LocationAccess } from '../phone';
import { amber, font, forest, useTheme } from '../theme';
import { Where } from '../Where';
import { Button, Initial, Lighthouse, LinkButton, Panel, Title, Words } from '../ui';

export function Home({ people, outlets, record, access, onAlert, onPeople, onOutlets, onRecording, onVoice, onLocation, place, connected, onConnect, onHelplines, numbers, onNumbers, onYou, onSetup, sendsItself, onNoTap, notInShortcut, onPrivacy }: {
  people: Person[]; outlets: string[]; record: RecordSettings; access: LocationAccess; onAlert: () => void; onPeople: () => void; onOutlets: () => void; onRecording: () => void; onVoice: () => void; onLocation: () => void; place: Place | null; connected: string[]; onConnect: () => void; onHelplines: () => void;
  numbers: string[]; onNumbers: () => void; onYou: () => void; onSetup: (() => void) | null; sendsItself: boolean;
  onPrivacy: () => void; onNoTap: (() => void) | null; notInShortcut: Person[];
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The big light shrinks on small phones so everything still fits.
  const ring = Math.max(210, Math.min(356, width - 34, height - edge.top - edge.bottom - 520));
  const lamp = ring * 0.71;
  const ready = people.length > 0;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: edge.top + 12, paddingBottom: edge.bottom + 16 }]}>
      <View style={styles.brand}>
        <Lighthouse size={34} />
        <Words style={{ fontFamily: font.heavy, fontSize: 21, lineHeight: 26 }}>Beacon</Words>
        <View style={{ flex: 1 }} />
        <LinkButton label="Help lines" onPress={onHelplines} />
        <LinkButton label="Fast start" name="Ways to start fast" onPress={onVoice} />
      </View>
      <Title center>{ready ? 'Need your people?' : 'Who should we text?'}</Title>
      <View style={styles.middle}>
        <View style={[styles.round, { width: ring, height: ring, borderWidth: 2, borderColor: t.ring }]}>
          <View style={[styles.round, { width: ring * 0.855, height: ring * 0.855, borderWidth: 6, borderColor: t.ring }]}>
            <Pressable
              accessibilityRole="button" onPress={ready ? onAlert : onPeople}
              accessibilityLabel={ready ? 'Alert them' : 'Add your people'}
              accessibilityHint={ready ? 'Starts a 3 second countdown, then sends your alert' : undefined}
              style={({ pressed }) => [styles.round, { width: lamp, height: lamp, backgroundColor: amber, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
            >
              <Words allowFontScaling={false} style={{ color: forest, fontFamily: font.heavy, fontSize: lamp * 0.155, lineHeight: lamp * 0.165, textAlign: 'center' }}>
                {ready ? 'Alert\nthem' : 'Add your\npeople'}
              </Words>
              {ready && <Words allowFontScaling={false} style={{ color: forest, fontFamily: font.bold, fontSize: 16 }}>Tap once</Words>}
            </Pressable>
          </View>
        </View>
        <Words style={{ color: t.muted, textAlign: 'center' }}>
          {ready ? sendsItself ? 'You get 3 seconds to cancel,\nthen it sends by itself.' : 'You get 3 seconds to cancel,\nthen tap Send.' : 'Pick people who will answer.'}
        </Words>
      </View>
      {ready && access !== 'on' && (
        <Panel style={{ gap: 10, borderWidth: 2, borderColor: t.problem }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.heavy, fontSize: 19, color: t.problem }}>
            {access === 'approx' ? 'Your exact location is off' : 'Your location is off'}
          </Words>
          <Words>
            {access === 'approx'
              ? 'Your messages can only give a rough area. In Settings, tap Location, then turn on Precise Location.'
              : access === 'off' ? "Location is off for your whole phone, so your messages can't say where you are. In Settings, go to Privacy & Security, then Location Services, and turn it on."
              : access === 'blocked' ? "Your messages can't say where you are. In Settings, tap Location, then While Using the App, and turn on Precise Location."
              : "Your messages can't say where you are until you allow it."}
          </Words>
          <Button label={access === 'ask' ? 'Turn on location' : 'Open Settings'} color={amber} ink={forest} onPress={onLocation} />
        </Panel>
      )}
      {ready && onNoTap && !sendsItself && (
        <Panel style={{ gap: 10, borderWidth: 2, borderColor: amber }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.heavy, fontSize: 19 }}>Your text still waits for you to tap Send</Words>
          <Words>Set up one shortcut. Then your text goes out by itself, and you can start it with "Hey Siri, I'm in trouble".</Words>
          <Button label="Set it up" color={amber} ink={forest} onPress={onNoTap} />
        </Panel>
      )}
      {ready && onSetup && (
        <Panel style={{ gap: 10 }}>
          <Words style={{ fontFamily: font.heavy, fontSize: 19 }}>Reach more places</Words>
          <Words>Add your social media, local police and anyone else who should know. It takes a few minutes, and you can skip any part.</Words>
          <Button label="Finish setting up" outline={t.outline} onPress={onSetup} />
        </Panel>
      )}
      {ready && (access === 'on' || access === 'approx') && (
        <Panel style={{ gap: 2 }}>
          <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Your location right now</Words>
          <Where place={place} />
        </Panel>
      )}
      {ready && (
        <Panel style={{ paddingTop: 6 }}>
          <View style={styles.row}>
            <Words style={{ fontFamily: font.bold }}>Your text goes to</Words>
            <LinkButton label="Edit" name="Edit your people" onPress={onPeople} />
          </View>
          <View style={styles.faces}>
            {people.slice(0, people.length > 8 ? 7 : 8).map((p) => (
              <View key={p.id} style={styles.face}>
                <Initial name={p.name} />
                <Words numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 20 }}>{p.name}</Words>
              </View>
            ))}
            {people.length > 8 && <Words style={{ fontFamily: font.bold, alignSelf: 'center' }}>and {people.length - 7} more</Words>}
          </View>
          {notInShortcut.length > 0 && (
            <Words style={{ color: t.problem, fontSize: 15, lineHeight: 21 }}>Your shortcut may not text {joinNames(notInShortcut)}. Add them to it, then test it again.</Words>
          )}
          {onNoTap && sendsItself && (
            <View style={styles.row}>
              <Words style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
                <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>Send button </Words>not needed
              </Words>
              <LinkButton label="Edit" name="Edit hands-free texts" onPress={onNoTap} />
            </View>
          )}
          <View style={[styles.row, { marginTop: 6 }]}>
            <Words numberOfLines={3} style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
              <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>Posts by itself to </Words>
              {connected.length ? connected.join(', ') : 'nowhere yet'}
            </Words>
            <LinkButton label={connected.length ? 'Edit' : 'Connect'} name="Edit connected accounts" onPress={onConnect} />
          </View>
          <View style={styles.row}>
            <Words numberOfLines={3} style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
              <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>You post to </Words>
              {outlets.length ? outlets.join(', ') : 'nowhere yet'}
            </Words>
            <LinkButton label={outlets.length ? 'Edit' : 'Add'} name="Edit where you post" onPress={onOutlets} />
          </View>
          <View style={styles.row}>
            <Words numberOfLines={3} style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
              <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>You call </Words>{['911', ...numbers].join(', ')}
            </Words>
            <LinkButton label={numbers.length ? 'Edit' : 'Add'} name="Edit emergency numbers" onPress={onNumbers} />
          </View>
          <View style={styles.row}>
            <Words style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
              <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>About you</Words>
            </Words>
            <LinkButton label="Edit" name="Edit about you" onPress={onYou} />
          </View>
          <View style={styles.row}>
            <Words style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
              <Words style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>Record </Words>{recordingLabel(record)}
            </Words>
            <LinkButton label={record.sound || record.video ? 'Edit' : 'Set up'} name="Set up recording" onPress={onRecording} />
          </View>
        </Panel>
      )}
      <Words style={{ color: t.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>Beacon version {app.expo.version}</Words>
      <View style={{ alignSelf: 'center' }}><LinkButton label="Privacy" onPress={onPrivacy} /></View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8 },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  round: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, rowGap: 10 },
  face: { alignItems: 'center', gap: 6, maxWidth: 88 },
});
