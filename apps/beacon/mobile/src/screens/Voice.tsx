import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { amber, font, forest, useTheme } from '../theme';
import { SAY } from './AutoText';
import { Button, LinkButton, Panel, Switcher, Title, Words } from '../ui';

const STEPS = ['Open the Settings app, then tap Action Button.', 'Swipe to Shortcut and tap Choose a Shortcut.', 'Pick Beacon, then I\u2019m in trouble.'];

export function Voice({ autoStart, sendsItself, onNoTap, onSave, onBack }: { autoStart: boolean; sendsItself: boolean; onNoTap: (() => void) | null; onSave: (on: boolean) => Promise<boolean>; onBack: () => void }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [problem, setProblem] = useState('');
  const siri = Platform.OS === 'ios';
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Start fast</Title>
        <Words style={{ color: t.muted }}>{sendsItself ? 'You get 3 seconds to cancel. Then it sends and records by itself.' : 'You get 3 seconds to cancel, then you tap Send.'}</Words>
      </View>
      {onNoTap && (
        <Panel style={{ gap: 10, borderWidth: 2, borderColor: amber }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28 }}>"{SAY}"</Words>
          <Words style={{ color: t.muted }}>No buttons. Made to text your location first, even while your phone is locked. Then Beacon opens and records. Tap below to allow it.</Words>
          <Button label="Set it up" color={amber} ink={forest} onPress={onNoTap} />
        </Panel>
      )}
      {siri && (
        <Panel style={{ gap: 10 }}>
          <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28 }}>Hold the Action Button</Words>
          <Words style={{ color: t.muted }}>The fastest way, on iPhones with the small button above the volume keys. Set it up one time:</Words>
          {STEPS.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
              <Words style={{ fontFamily: font.bold }}>{i + 1}.</Words>
              <Words style={{ flex: 1 }}>{s}</Words>
            </View>
          ))}
          <Words style={{ color: t.muted }}>Made to text first, even while your phone is locked. Then your phone has to see your face, so Beacon can open and record.</Words>
        </Panel>
      )}
      <Panel style={{ gap: 6 }}>
        <Words style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28 }}>{siri ? '"Hey Siri, start Beacon"' : '"Hey Google, open Beacon"'}</Words>
        <Words style={{ color: t.muted }}>
          {siri ? 'Starts the countdown, so you can still cancel. A locked phone has to see your face first, before anything is sent.' : 'Opens Beacon. Turn on the switch below to start the countdown too. A locked phone may ask you to unlock it first.'}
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
