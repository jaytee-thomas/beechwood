// Sets up texts that send with no Send button, through a shortcut the person makes one time.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TEST_TEXT, joinNames, type Person } from '../alert';
import { copy } from '../phone';
import { openNewShortcut, runShortcut } from '../shortcut';
import { SHORTCUT_NAME } from '../shortcutLink';
import { amber, font, forest, useTheme } from '../theme';
import { Button, How, LinkButton, Panel, Title, Words, useEditing } from '../ui';

export function NoTap({ people, on, onSave, onBack, inSetup }: {
  people: Person[]; on: boolean; onSave: (on: boolean) => Promise<boolean>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [stage, setStage] = useState<'idle' | 'running' | 'check'>('idle');
  const [note, setNote] = useState('');
  useEditing(stage === 'check');
  const strong = (words: string) => <Words style={{ fontFamily: font.bold }}>{words}</Words>;
  const steps = [
    <>Tap {strong('Open Shortcuts')} below. It starts a new, empty shortcut.</>,
    <>Search for {strong('Send Message')} and tap it.</>,
    <>Tap {strong('Message')}, then pick {strong('Shortcut Input')}.</>,
    <>Tap {strong('Recipients')} and add {people.length ? strong(joinNames(people)) : 'your people'}. If someone has two numbers, pick one.</>,
    <>Tap the small arrow on Send Message. Make sure {strong('Show Compose Sheet')} is off. Older iPhones call it Show When Run.</>,
    <>Tap the name at the top, choose Rename, and paste {strong(SHORTCUT_NAME)}. Then tap Done.</>,
  ];
  const test = async () => {
    setNote('');
    setStage('running');
    const result = await runShortcut(TEST_TEXT);
    setStage(result === 'failed' ? 'idle' : 'check');
    if (result === 'failed') setNote(`The shortcut did not run. Check that its name is exactly ${SHORTCUT_NAME}, then try again.`);
  };
  const answer = async (gotIt: boolean) => {
    setStage('idle');
    if (gotIt) setNote((await onSave(true)) ? '' : "Your phone couldn't save that. Try again.");
    else setNote('Then Beacon keeps opening Messages for you. Check the steps above and try again.');
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Texts with no Send button</Title>
        <Words style={{ color: t.muted }}>Free, and from your own number. You set it up one time in Apple's Shortcuts app.</Words>
        <How kind={on ? 'auto' : 'send'} />
      </View>
      {on && (
        <Panel style={{ gap: 10 }}>
          <Words style={{ fontFamily: font.bold, fontSize: 19 }}>It's on</Words>
          <Words>When you add or remove someone in Beacon, change the shortcut's recipients too.</Words>
          <Button label="Turn off" height={48} outline={t.outline} onPress={() => onSave(false)} />
        </Panel>
      )}
      <Panel style={{ gap: 12 }}>
        {steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Words style={{ fontFamily: font.bold }}>{i + 1}.</Words>
            <Words style={{ flex: 1 }}>{s}</Words>
          </View>
        ))}
        <Button label="Open Shortcuts" outline={t.outline} onPress={async () => {
          await copy(SHORTCUT_NAME);
          if (!(await openNewShortcut())) setNote('Your phone could not open Shortcuts. Get it free from the App Store.');
        }} />
      </Panel>
      <Panel style={{ gap: 10 }}>
        <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Now test it</Words>
        {stage === 'check' ? (
          <>
            <Words>Look in Messages. Did the test text go out without you tapping Send?</Words>
            <Button label="Yes, it went out" color={amber} ink={forest} onPress={() => answer(true)} />
            <Button label="No" height={48} outline={t.outline} onPress={() => answer(false)} />
          </>
        ) : (
          <>
            <Words>This sends your people a text that says it is only a test. If your iPhone asks, tap {strong('Always Allow')}.</Words>
            <Button label={stage === 'running' ? 'Testing' : 'Send the test'} color={amber} ink={forest} onPress={() => { if (stage === 'idle') test(); }} />
          </>
        )}
        {!!note && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{note}</Words>}
      </Panel>
    </ScrollView>
  );
}
