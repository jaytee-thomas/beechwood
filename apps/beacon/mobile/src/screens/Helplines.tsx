import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HELPLINES } from '../helplines';
import { call, startText } from '../phone';
import { font, useTheme } from '../theme';
import { Button, LinkButton, Panel, Title, Words } from '../ui';

export function Helplines({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [problem, setProblem] = useState('');
  const go = async (work: Promise<boolean>) => setProblem((await work) ? '' : 'This device could not open that.');
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 14, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Help lines</Title>
        <Words style={{ color: t.muted }}>Free lines in the United States, with people trained to help.</Words>
      </View>
      {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, paddingHorizontal: 8 }}>{problem}</Words>}
      <Panel style={{ gap: 10 }}>
        <Words style={{ fontFamily: font.bold, fontSize: 19 }}>911</Words>
        <Words style={{ color: t.muted }}>Call if you can. Texting 911 only works in some areas. If it doesn't work where you are, you should get a text back saying so.</Words>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Call 911" height={52} color="#C9321A" ink="#FFFFFF" style={{ flex: 1 }} onPress={() => go(call('911'))} />
          <Button label="Text 911" height={52} outline={t.outline} style={{ flex: 1 }} onPress={() => go(startText('911'))} />
        </View>
      </Panel>
      {HELPLINES.map((h) => (
        <Panel key={h.name} style={{ gap: 10 }}>
          <View>
            <Words style={{ fontFamily: font.bold, fontSize: 19 }}>{h.name}</Words>
            <Words style={{ color: t.muted }}>{h.about}</Words>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {h.call && <Button label="Call" name={`Call ${h.name}`} height={48} size={17} outline={t.outline} style={{ flex: 1 }} onPress={() => go(call(h.call!))} />}
            {h.text && <Button label={h.say ? `Text ${h.say}` : 'Text'} name={`Text ${h.name}`} height={48} size={17} outline={t.outline} style={{ flex: 1 }} onPress={() => go(startText(h.text!))} />}
          </View>
        </Panel>
      ))}
    </ScrollView>
  );
}
