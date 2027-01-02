// Sets up texts that send with no Send button, through a shortcut the person makes one time.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TEST_TEXT, joinNames, type Person } from '../alert';
import { copy } from '../phone';
import { openNewShortcut, testShortcut } from '../shortcut';
import { SHORTCUT_NAME } from '../shortcutLink';
import { amber, font, forest, useTheme } from '../theme';
import { Button, How, LinkButton, Panel, Title, Words, useEditing } from '../ui';

export function NoTap({ people, on, onSave, onBack, inSetup }: {
  people: Person[]; on: boolean; onSave: (name: string | null) => Promise<boolean>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [stage, setStage] = useState<'idle' | 'running' | 'check'>('idle');
  const [note, setNote] = useState('');
  const [name, setName] = useState(SHORTCUT_NAME);
  useEditing(stage === 'check');
  const strong = (words: string) => <Words style={{ fontFamily: font.bold }}>{words}</Words>;
  const steps = [
    <>Tap {strong('Open Shortcuts')} below. If you see {strong('Describe a shortcut')}, don't type in it. Tap {strong('Edit')} at the top.</>,
    <>Tap {strong('Add Action')} or the search bar. Add these, in this order: {strong('Get Current Location')}, {strong('Get Maps URL')}, {strong('Send Message')}, {strong('Text Sent, Open Beacon')}. The order matters. Drag a box to move it.</>,
    <>In Send Message, tap the message box. Pick {strong('Shortcut Input')}, type {strong('I need help. I am here:')} and then pick {strong('Maps URL')}. If Maps URL turns red, the boxes are out of order.</>,
    <>Tap {strong('Recipients')} and add {people.length ? strong(joinNames(people)) : 'your people'}. If someone has two numbers, pick one.</>,
    <>Tap the small arrow on Send Message. Turn {strong('Show Compose Sheet')} off. Older iPhones call it Show When Run. If this is on, Messages keeps opening.</>,
    <>Tap the name at the top, choose Rename, and paste {strong(SHORTCUT_NAME)}.</>,
    <>Tap the round i button, then Privacy. Turn {strong('Allow Running When Locked')} on if you see it. Then tap Done.</>,
  ];
  const test = async () => {
    setNote('');
    setStage('running');
    const { result, name: worked, reason } = await testShortcut(TEST_TEXT);
    setName(worked);
    setStage(result === 'failed' ? 'idle' : 'check');
    if (result === 'failed') setNote(`The shortcut did not run. ${reason ? `Your iPhone said: ${reason}\n` : ''}Check two things in the shortcut:\n1. The boxes are in the same order as step 2. Nothing in the message is red. If Maps URL is red, drag Get Maps URL above Send Message.\n2. The name is ${SHORTCUT_NAME}`);
  };
  const answer = async (gotIt: boolean) => {
    setStage('idle');
    if (gotIt) setNote((await onSave(name)) ? '' : "Your phone couldn't save that. Try again.");
    else setNote('Then Beacon keeps opening Messages for you. Check the steps above and try again.');
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Hands-free help</Title>
        <Words style={{ color: t.muted }}>Say "Hey Siri, I'm in trouble" or press Alert them, and your text goes out with no Send button. It is free and comes from your own number.</Words>
        <How kind={on ? 'auto' : 'send'} />
      </View>
      {on && (
        <Panel style={{ gap: 10 }}>
          <Words style={{ fontFamily: font.bold, fontSize: 19 }}>It's on</Words>
          <Words>Now lock your phone and say "Hey Siri, I'm in trouble". The text goes first. Then your phone asks to see your face, so Beacon can open and record.</Words>
          <Words>When you add or remove someone in Beacon, change the shortcut's recipients too.</Words>
          <Button label="Turn off" height={48} outline={t.outline} onPress={() => onSave(null)} />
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
            {people.length > 0 && <Words style={{ color: t.muted }}>Beacon has {joinNames(people)}. If the text went to anyone else, add them to Beacon too, so you can call them during an alert.</Words>}
            <Button label="Yes, it went out" color={amber} ink={forest} onPress={() => answer(true)} />
            <Button label="No" height={48} outline={t.outline} onPress={() => answer(false)} />
          </>
        ) : (
          <>
            <Words>Tell your people first. They get a real text with your location that starts by saying it is only a test. If your iPhone asks, tap {strong('Always Allow')}.</Words>
            {stage === 'running' && <Words style={{ color: t.muted }}>Looking for your shortcut. The screen may switch back and forth a few times.</Words>}
            <Button label={stage === 'running' ? 'Testing' : 'Send the test'} color={amber} ink={forest} onPress={() => { if (stage === 'idle') test(); }} />
          </>
        )}
        {!!note && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{note}</Words>}
      </Panel>
    </ScrollView>
  );
}
