// A list you can add to and remove from. Emergency numbers, emails and websites all use it.
import { useState } from 'react';
import { TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { amber, font, forest, useTheme } from '../theme';
import { Button, LinkButton, Panel, Words, useEditing } from '../ui';
import type { ReactNode } from 'react';

type Row = { id: string; name: string; detail: string };
type Typed = { name: string; value: string };

export function AddList({ title, about, how, rows, ideas = [], add, valueLabel, keyboard, max = 50, onAdd, onRemove }: {
  title: string; about: string; how: ReactNode; rows: Row[]; ideas?: string[]; add: string; valueLabel: string; keyboard: KeyboardTypeOptions; max?: number;
  onAdd: (typed: Typed) => Promise<string>; onRemove: (id: string) => void; // onAdd gives back what is wrong, or ''
}) {
  const t = useTheme();
  const [draft, setDraft] = useState<Typed | null>(null);
  const [problem, setProblem] = useState('');
  useEditing(!!draft);
  const input = { fontFamily: font.regular, fontSize: 19, minHeight: 54, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, color: t.ink, borderColor: t.outline, backgroundColor: t.ground };
  const save = async () => {
    if (!draft) return;
    const wrong = await onAdd(draft);
    setProblem(wrong);
    if (!wrong) setDraft(null);
  };
  const left = ideas.filter((idea) => !rows.some((r) => r.name === idea));
  return (
    <Panel style={{ gap: 10 }}>
      <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 19 }}>{title}</Words>
      <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{about}</Words>
      {how}
      {rows.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderTopWidth: 1, borderColor: t.ring }}>
          <View style={{ flex: 1 }}>
            <Words numberOfLines={1} style={{ fontFamily: font.bold }}>{r.name}</Words>
            <Words numberOfLines={1} style={{ color: t.muted, fontSize: 15 }}>{r.detail}</Words>
          </View>
          <LinkButton label="Remove" name={`Remove ${r.name}`} onPress={() => onRemove(r.id)} />
        </View>
      ))}
      {draft ? (
        <>
          <Words style={{ fontFamily: font.bold }}>Name</Words>
          <TextInput accessibilityLabel={`${title} name`} value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={40} style={input} />
          <Words style={{ fontFamily: font.bold }}>{valueLabel}</Words>
          <TextInput accessibilityLabel={valueLabel} value={draft.value} onChangeText={(value) => setDraft({ ...draft, value })} keyboardType={keyboard} autoCapitalize="none" autoCorrect={false} maxLength={300} style={input} />
          {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
          <Button label="Save" color={amber} ink={forest} onPress={save} />
          <Button label="Never mind" height={48} onPress={() => { setDraft(null); setProblem(''); }} />
        </>
      ) : rows.length < max && (
        <>
          {left.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {left.map((idea) => <Button key={idea} label={`+ ${idea}`} name={`Add ${idea}`} height={44} size={15} outline={t.outline} onPress={() => setDraft({ name: idea, value: '' })} />)}
            </View>
          )}
          <Button label={add} height={52} outline={t.outline} onPress={() => setDraft({ name: '', value: '' })} />
        </>
      )}
    </Panel>
  );
}
