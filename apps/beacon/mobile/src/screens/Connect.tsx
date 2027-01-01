import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SERVICES, checkValues, prepare, secretTopic, sendHard, serviceOf, type Connection, type Kind } from '../connect';
import { TEST_TEXT, type Me, type Person } from '../alert';
import { fromBeacon, sendAll } from '../texter';
import { amber, font, forest, useTheme } from '../theme';
import { Button, How, LinkButton, Panel, Title, Words, useEditing } from '../ui';

const TEST_WORDS = 'This is only a test. I connected this to Beacon, so an alert can show up here if I ever need help.';

export function Connect({ connections, onAdd, onRemove, onBack, inSetup, people, me }: {
  people: Person[]; me: Me;
  connections: Connection[]; onAdd: (c: Connection) => Promise<boolean>; onRemove: (id: string) => Promise<boolean>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [draft, setDraft] = useState<{ kind: Kind; values: Record<string, string> } | null>(null);
  const [problem, setProblem] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEditing(!!draft);
  const input = { fontFamily: font.regular, fontSize: 18, minHeight: 54, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, color: t.ink, borderColor: t.outline, backgroundColor: t.ground };
  const line = { borderTopWidth: 1, borderColor: t.ring };

  const open = (kind: Kind) => {
    setProblem('');
    setNote('');
    setDraft({ kind, values: kind === 'ntfy' ? { topic: secretTopic() } : {} });
  };
  const connect = async () => {
    if (!draft || busy) return;
    const checked = checkValues(draft.kind, draft.values);
    if (!checked.ok) return setProblem(checked.problem);
    setBusy(true);
    setProblem('');
    const ready = await prepare(draft.kind, checked.values);
    setBusy(false);
    if (!ready.ok) return setProblem(ready.problem);
    if (await onAdd({ id: `c${Date.now()}`, kind: draft.kind, name: ready.name, values: ready.values })) {
      setDraft(null);
      setNote(`${ready.name} is connected. Send a test to make sure it works.`);
    } else setProblem("Your phone couldn't save that. Try again.");
  };
  const test = async (c: Connection) => {
    setProblem('');
    setNote(`Sending a test to ${c.name}.`);
    const ok = c.kind === 'texts'
      ? !!(await sendAll(c.values, { people: people.map((p) => p.phone), emails: [], subject: 'Beacon test', text: fromBeacon(me, TEST_TEXT), spoken: '' }))?.texts.every((x) => x.ok)
      : await sendHard(c, { title: 'Beacon test', words: TEST_WORDS, place: null, urgent: false }, fetch, [1500]);
    setNote(ok ? `The test went to ${c.name}. Check that it showed up.` : '');
    if (!ok) setProblem(`The test did not reach ${c.name}. Remove it and connect it again.`);
  };
  const service = draft && serviceOf(draft.kind);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
        {(draft || !inSetup) && (
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}>
            <LinkButton label="Back" name={inSetup ? 'Back to the list' : undefined} onPress={() => { if (draft) { setDraft(null); setProblem(''); } else onBack(); }} />
          </View>
        )}
        {draft && service ? (
          <>
            <Title>{`Connect ${service.name}`}</Title>
            <Panel style={{ gap: 12 }}>
              {service.steps.map((s, i) => (
                <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
                  <Words style={{ fontFamily: font.bold }}>{i + 1}.</Words>
                  <Words style={{ flex: 1 }}>{s}</Words>
                </View>
              ))}
              {service.site && <Button label="Open that page" height={48} size={17} outline={t.outline} onPress={() => Linking.openURL(service.site!).catch(() => setProblem('Your phone could not open that page.'))} />}
            </Panel>
            <Panel style={{ gap: 10 }}>
              {service.fields.map((f) => (
                <View key={f.key} style={{ gap: 6 }}>
                  <Words style={{ fontFamily: font.bold }}>{f.label}</Words>
                  <TextInput accessibilityLabel={f.label} value={draft.values[f.key] ?? ''} secureTextEntry={f.secret} autoCapitalize="none" autoCorrect={false} maxLength={500} style={input}
                    onChangeText={(v) => setDraft({ ...draft, values: { ...draft.values, [f.key]: v } })} />
                </View>
              ))}
              {draft.kind === 'ntfy' && <Button label="Share the name" height={48} size={17} outline={t.outline} onPress={() => { Share.share({ message: `Please get my emergency alerts. Install the free ntfy app, tap +, and type: ${draft.values.topic}` }).catch(() => {}); }} />}
              {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
              <Button label={busy ? 'Checking' : 'Connect'} color={amber} ink={forest} onPress={connect} />
              <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>This stays in your phone's locked storage. Beechwood never sees it.</Words>
            </Panel>
          </>
        ) : (
          <>
            <View style={{ paddingHorizontal: 8, gap: 8 }}>
              <Title>Posts by itself</Title>
              <Words style={{ color: t.muted }}>Connect these once. Every alert then goes out to all of them at the same time, with no tap.</Words>
              <How kind="auto" />
            </View>
            {!!note && <Words accessibilityLiveRegion="polite" style={{ paddingHorizontal: 8 }}>{note}</Words>}
            {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, paddingHorizontal: 8 }}>{problem}</Words>}
            {connections.length > 0 && (
              <Panel style={{ paddingVertical: 4 }}>
                {connections.map((c, i) => (
                  <View key={c.id} style={[{ paddingVertical: 10, gap: 8 }, i > 0 && line]}>
                    <Words numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 19 }}>{c.name}</Words>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button label="Send a test" name={`Send a test to ${c.name}`} height={48} size={17} outline={t.outline} style={{ flex: 1 }} onPress={() => test(c)} />
                      <Button label="Remove" name={`Remove ${c.name}`} height={48} size={17} style={{ flex: 1 }} onPress={async () => { setNote(''); setProblem((await onRemove(c.id)) ? '' : "Your phone couldn't remove that. Try again."); }} />
                    </View>
                  </View>
                ))}
              </Panel>
            )}
            <Panel style={{ paddingVertical: 4 }}>
              {SERVICES.map((s, i) => (
                <View key={s.kind} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 10 }, i > 0 && line]}>
                  <View style={{ flex: 1 }}>
                    <Words style={{ fontFamily: font.bold, fontSize: 19 }}>{s.name}</Words>
                    <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{s.about}</Words>
                  </View>
                  <LinkButton label="Connect" name={`Connect ${s.name}`} onPress={() => open(s.kind)} />
                </View>
              ))}
            </Panel>
            <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21, paddingHorizontal: 8 }}>
              Facebook, Instagram and TikTok don't let an app post to your own page by itself. Those are under "One tap each" on the home screen.
            </Words>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
