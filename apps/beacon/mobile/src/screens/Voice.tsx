import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, useTheme } from '../theme';
import { LinkButton, Panel, Switcher, Title, Words } from '../ui';

export function Voice({ autoStart, onSave, onBack }: { autoStart: boolean; onSave: (on: boolean) => Promise<boolean>; onBack: () => void }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [problem, setProblem] = useState('');
  const siri = Platform.OS === 'ios';
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Start by voice</Title>
        <Words style={{ color: t.muted }}>You still get 3 seconds to cancel, and you still tap Send.</Words>
      </View>
      <Panel style={{ gap: 6 }}>
        <Words style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28 }}>{siri ? '"Hey Siri, start Beacon"' : '"Hey Google, open Beacon"'}</Words>
        <Words style={{ color: t.muted }}>
          {siri ? 'Opens Beacon and starts the countdown. A locked phone may ask you to unlock it first.' : 'Opens Beacon. Turn on the switch below to start the countdown too. A locked phone may ask you to unlock it first.'}
        </Words>
      </Panel>
      <Panel style={{ paddingVertical: 4 }}>
        <Switcher label="Start when Beacon opens" on={autoStart}
          detail="The countdown begins every time you open Beacon. Tap Cancel if you only want to change something."
          onChange={async (on) => setProblem((await onSave(on)) ? '' : "Your phone couldn't save that. Free up some space and try again.")} />
      </Panel>
      {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, paddingHorizontal: 8 }}>{problem}</Words>}
    </ScrollView>
  );
}
