import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_PEOPLE, TEST_TEXT, checkPerson, showPhone, type Person } from '../alert';
import { pickContact, type Picked } from '../contacts';
import { openText } from '../phone';
import { amber, font, forest, paper, useTheme } from '../theme';
import { Button, How, Initial, LinkButton, Panel, Title, Words, useEditing } from '../ui';

type Draft = { id: string | null; name: string; phone: string };

export function People({ people, onSave, onBack, inSetup, sendsItself }: { inSetup?: boolean; sendsItself: boolean; people: Person[]; onSave: (people: Person[]) => Promise<boolean>; onBack: () => void }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [choose, setChoose] = useState<Picked | null>(null); // someone with more than one number
  const [problem, setProblem] = useState('');
  useEditing(!!draft);
  const input = [styles.input, { color: t.ink, borderColor: t.outline, backgroundColor: t.ground }];

  const store = async (next: Person[]) => {
    if (await onSave(next)) {
      setDraft(null);
      setProblem('');
    } else setProblem("Your phone couldn't save that. Free up some space and try again.");
  };

  const save = (d: Draft) => {
    const checked = checkPerson(d, people.filter((p) => p.id !== d.id));
    if (!checked.ok) return setProblem(checked.problem);
    const person = { id: d.id ?? String(Date.now()), name: checked.name, phone: checked.phone };
    store(d.id ? people.map((p) => (p.id === d.id ? person : p)) : [...people, person]);
  };

  const pick = async () => {
    setProblem('');
    setChoose(null);
    try {
      const picked = await pickContact();
      if (picked === 'blocked') return setProblem('Beacon is not allowed to see your contacts. You can type the number instead.');
      if (!picked) return;
      if (!picked.phones.length) return setProblem(`${picked.name || 'That contact'} has no phone number Beacon can text.`);
      if (!picked.name) return setDraft({ id: null, name: '', phone: showPhone(picked.phones[0].phone) });
      if (picked.phones.length > 1) return setChoose(picked);
      save({ id: null, name: picked.name, phone: picked.phones[0].phone });
    } catch {
      setProblem("Your phone couldn't open your contacts. You can type the number instead.");
    }
  };

  const test = async () => {
    if ((await openText(people, TEST_TEXT)) === 'unavailable') setProblem("This device can't send texts.");
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }]}>
        {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <Title>Your people</Title>
          <Words style={{ color: t.muted }}>Add everyone who would come looking for you, up to {MAX_PEOPLE}. They get one group text and can see each other's numbers.</Words>
          <How kind={sendsItself ? 'auto' : 'send'} />
        </View>
        {people.length > 0 && (
          <Panel style={{ paddingVertical: 4 }}>
            {people.map((p, i) => (
              <View key={p.id} style={[styles.person, i > 0 && { borderTopWidth: 1, borderColor: t.ring }]}>
                <Initial name={p.name} />
                <View style={{ flex: 1 }}>
                  <Words numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 19 }}>{p.name}</Words>
                  <Words style={{ color: t.muted, fontSize: 16 }}>{showPhone(p.phone)}</Words>
                </View>
                <LinkButton label="Edit" name={`Edit ${p.name}`} onPress={() => { setProblem(''); setDraft({ id: p.id, name: p.name, phone: showPhone(p.phone) }); }} />
              </View>
            ))}
          </Panel>
        )}
        {draft ? (
          <Panel style={{ gap: 10 }}>
            <Words style={{ fontFamily: font.bold }}>Name</Words>
            <TextInput accessibilityLabel="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} autoCapitalize="words" autoCorrect={false} maxLength={30} style={input} />
            <Words style={{ fontFamily: font.bold }}>Phone number</Words>
            <TextInput accessibilityLabel="Phone number" value={draft.phone} onChangeText={(phone) => setDraft({ ...draft, phone })} keyboardType="phone-pad" maxLength={24} style={input} />
            {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
            <Button label="Save" color={amber} ink={forest} onPress={() => save(draft)} />
            {draft.id && <Button label="Remove" height={48} outline={t.outline} onPress={() => store(people.filter((p) => p.id !== draft.id))} />}
            <Button label="Never mind" height={48} onPress={() => { setDraft(null); setProblem(''); }} />
          </Panel>
        ) : choose ? (
          <Panel style={{ gap: 10 }}>
            <Words style={{ fontFamily: font.bold }}>Which number gets {choose.name}'s texts?</Words>
            {choose.phones.map((n) => <Button key={n.phone} label={n.label} height={56} size={17} outline={t.outline} onPress={() => { setChoose(null); save({ id: null, name: choose.name, phone: n.phone }); }} />)}
            <Button label="Never mind" height={48} onPress={() => setChoose(null)} />
          </Panel>
        ) : (
          <>
            {people.length < MAX_PEOPLE && <Button label={people.length ? 'Pick another person' : 'Pick from your contacts'} color={amber} ink={forest} onPress={pick} />}
            {people.length < MAX_PEOPLE && <Button label="Type a number" height={48} onPress={() => { setProblem(''); setDraft({ id: null, name: '', phone: '' }); }} />}
            {people.length > 0 && <Button label="Send them a test text" outline={t.outline} onPress={test} />}
            {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, textAlign: 'center' }}>{problem}</Words>}
            <View style={{ paddingHorizontal: 8, gap: 10 }}>
              <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 19 }}>What they get</Words>
              <View style={[styles.bubble, { backgroundColor: t.isDark ? paper : '#FFFFFF' }]}>
                <Words style={{ color: forest }}>{'I need help. I am here:\nGPS (latitude, longitude)\nNear (street address)\n(map link)\nPlease call me now. Sent (date and time).'}</Words>
              </View>
              <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Names and numbers stay on this phone.</Words>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 18 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80 },
  input: { fontFamily: font.regular, fontSize: 19, minHeight: 54, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14 },
  bubble: { borderRadius: 22, borderBottomLeftRadius: 6, paddingHorizontal: 18, paddingVertical: 16 },
});
