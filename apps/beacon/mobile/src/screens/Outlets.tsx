import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APPS, MAX_EMAILS, checkEmail, type AppOutlet, type OutletSettings } from '../outlets';
import { amber, font, forest, useTheme } from '../theme';
import { Button, LinkButton, Panel, Switcher, Title, Words } from '../ui';

export function Outlets({ settings, onSave, onBack }: {
  settings: OutletSettings; onSave: (change: (now: OutletSettings) => OutletSettings) => Promise<boolean>; onBack: () => void;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [draft, setDraft] = useState<{ name: string; address: string } | null>(null);
  const [problem, setProblem] = useState('');
  const input = [styles.input, { color: t.ink, borderColor: t.outline, backgroundColor: t.ground }];
  const line = { borderTopWidth: 1, borderColor: t.ring };

  const store = async (change: (now: OutletSettings) => OutletSettings) => {
    const saved = await onSave(change);
    setProblem(saved ? '' : "Your phone couldn't save that. Free up some space and try again.");
    return saved;
  };
  const flip = (id: AppOutlet, on: boolean) =>
    store((now) => ({ ...now, apps: on ? [...now.apps, id] : now.apps.filter((a) => a !== id) }));
  const addEmail = async () => {
    if (!draft) return;
    const checked = checkEmail(draft, settings.emails);
    if (!checked.ok) return setProblem(checked.problem);
    const email = { id: `email-${Date.now()}`, name: checked.name, address: checked.address };
    if (await store((now) => ({ ...now, emails: [...now.emails, email] }))) setDraft(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }]}>
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <Title>One tap each</Title>
          <Words style={{ color: t.muted }}>Turn on every one you use. Beacon lines them up after your text. These companies make you tap Post yourself.</Words>
        </View>
        <Panel style={{ paddingVertical: 4 }}>
          {APPS.map((a, i) => (
            <View key={a.id} style={i > 0 && line}>
              <Switcher label={a.name} detail={a.how} on={settings.apps.includes(a.id)} onChange={(on) => flip(a.id, on)} />
            </View>
          ))}
        </Panel>
        <Panel style={{ paddingVertical: 4 }}>
          <Switcher
            label="Show my location in public posts" on={settings.publicLocation}
            detail="Anyone who sees the post will know where you are. Turn this off if someone might be looking for you."
            onChange={(publicLocation) => store((now) => ({ ...now, publicLocation }))}
          />
        </Panel>
        <Panel style={{ gap: 10 }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 19 }}>Email someone too</Words>
          <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Your church, your job, a newsroom. One email goes to all of them, with your location.</Words>
          {settings.emails.map((e) => (
            <View key={e.id} style={[styles.row, line]}>
              <View style={{ flex: 1 }}>
                <Words numberOfLines={1} style={{ fontFamily: font.bold }}>{e.name}</Words>
                <Words numberOfLines={1} style={{ color: t.muted, fontSize: 15 }}>{e.address}</Words>
              </View>
              <LinkButton label="Remove" name={`Remove ${e.name}`} onPress={() => store((now) => ({ ...now, emails: now.emails.filter((x) => x.id !== e.id) }))} />
            </View>
          ))}
          {draft ? (
            <>
              <Words style={{ fontFamily: font.bold }}>Name</Words>
              <TextInput accessibilityLabel="Outlet name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={30} style={input} />
              <Words style={{ fontFamily: font.bold }}>Email address</Words>
              <TextInput accessibilityLabel="Email address" value={draft.address} onChangeText={(address) => setDraft({ ...draft, address })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={120} style={input} />
              <Button label="Save" color={amber} ink={forest} onPress={addEmail} />
              <Button label="Never mind" height={48} onPress={() => { setDraft(null); setProblem(''); }} />
            </>
          ) : (
            settings.emails.length < MAX_EMAILS && <Button label="Add an email" height={52} outline={t.outline} onPress={() => setDraft({ name: '', address: '' })} />
          )}
          {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
        </Panel>
        <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21, paddingHorizontal: 8 }}>
          For anything else, "More apps" opens your phone's share menu during an alert.
        </Words>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68 },
  input: { fontFamily: font.regular, fontSize: 19, minHeight: 54, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14 },
});
