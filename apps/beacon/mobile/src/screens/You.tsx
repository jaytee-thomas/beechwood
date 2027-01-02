import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cleanPhone, showPhone, type Me } from '../alert';
import { font, useTheme } from '../theme';
import { LinkButton, Panel, Title, Words } from '../ui';

/** Saves as you type, so there is no button to forget. */
export function You({ me, onSave, onBack, inSetup }: { me: Me; onSave: (me: Me) => Promise<boolean>; onBack: () => void; inSetup?: boolean }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [typed, setTyped] = useState({ ...me, phone: me.phone && showPhone(me.phone) });
  const [problem, setProblem] = useState('');
  const badPhone = !!typed.phone.trim() && !cleanPhone(typed.phone);
  const change = async (next: typeof typed) => {
    setTyped(next);
    const ok = await onSave({ name: next.name.trim(), phone: cleanPhone(next.phone) ?? '', notes: next.notes.trim() });
    setProblem(ok ? '' : "Your phone couldn't save that. Free up some space and try again.");
  };
  const input = { fontFamily: font.regular, fontSize: 19, minHeight: 54, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, color: t.ink, borderColor: t.outline, backgroundColor: t.ground };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
        {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <Title>About you</Title>
          <Words style={{ color: t.muted }}>This goes in your alerts, so people know who needs help.</Words>
        </View>
        <Panel style={{ gap: 10 }}>
          <Words style={{ fontFamily: font.bold }}>Your name</Words>
          <TextInput accessibilityLabel="Your name" value={typed.name} onChangeText={(name) => change({ ...typed, name })} autoCapitalize="words" autoCorrect={false} maxLength={40} style={input} />
          <Words style={{ fontFamily: font.bold }}>Your phone number</Words>
          <TextInput accessibilityLabel="Your phone number" value={typed.phone} onChangeText={(phone) => change({ ...typed, phone })} keyboardType="phone-pad" maxLength={24} style={input} />
          {badPhone && <Words style={{ color: t.problem }}>Enter the full number, with area code.</Words>}
          <Words style={{ fontFamily: font.bold }}>What should rescuers know?</Words>
          <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Medical needs, what you look like, your car and plate.</Words>
          <TextInput accessibilityLabel="What should rescuers know" value={typed.notes} onChangeText={(notes) => change({ ...typed, notes })} multiline maxLength={200} style={[input, { minHeight: 110, paddingVertical: 12, textAlignVertical: 'top' }]} />
          {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
          <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Your number and notes go in private messages only, never in public posts.</Words>
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
