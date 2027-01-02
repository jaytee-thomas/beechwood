import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showPhone } from '../alert';
import { NUMBER_IDEAS, checkNumber, type OutletSettings } from '../outlets';
import { font, useTheme } from '../theme';
import { How, LinkButton, Panel, Title, Words } from '../ui';
import { AddList } from './AddList';

export function Numbers({ settings, onSave, onBack, inSetup }: {
  settings: OutletSettings; onSave: (change: (now: OutletSettings) => OutletSettings) => Promise<boolean>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
        {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <Title>Emergency numbers</Title>
          <Words style={{ color: t.muted }}>These wait on the alert screen, one tap away.</Words>
        </View>
        <Panel style={{ gap: 8 }}>
          <Words style={{ fontFamily: font.bold, fontSize: 19 }}>911</Words>
          <Words style={{ color: t.muted }}>Already set up, along with Text 911 and national help lines. Phones don't let any app call 911 without you, so you tap and confirm.</Words>
          <How kind="call" />
        </Panel>
        <AddList
          title="Add your own" about="Look up the regular numbers where you live and work." how={<How kind="call" />}
          rows={settings.numbers.map((n) => ({ id: n.id, name: n.name, detail: showPhone(n.phone) }))} ideas={NUMBER_IDEAS} add="Add another number" valueLabel="Phone number" keyboard="phone-pad"
          onAdd={async ({ name, value }) => {
            const ok = checkNumber({ name, phone: value }, settings.numbers);
            if (!ok.ok) return ok.problem;
            const saved = await onSave((now) => ({ ...now, numbers: [...now.numbers, { id: `number-${Date.now()}`, name: ok.name, phone: ok.phone }] }));
            return saved ? '' : "Your phone couldn't save that. Free up some space and try again.";
          }}
          onRemove={(id) => { onSave((now) => ({ ...now, numbers: now.numbers.filter((n) => n.id !== id) })); }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
