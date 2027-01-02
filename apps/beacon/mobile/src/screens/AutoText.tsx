// Lets Beacon text people by itself. Apple shows one question for each person, and that is the whole setup.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TEST_TEXT, joinNames, type Person } from '../alert';
import { TEST_MINUTES, lastSiriSend, makeSiriATest, mostPeople, sendDirect } from '../direct';
import { amber, font, forest, useTheme } from '../theme';
import { Button, How, LinkButton, Panel, Title, Words } from '../ui';

export const SAY = 'Hey Siri, tell Beacon I\u2019m in trouble';

export function AutoText({ people, allowed, onAsk, onBack, inSetup }: {
  people: Person[]; allowed: string[]; onAsk: () => Promise<string>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [siriTest, setSiriTest] = useState(false);
  const [result, setResult] = useState('');
  const limit = mostPeople();
  const ready = people.filter((p) => allowed.includes(p.phone));
  const missing = people.filter((p) => !allowed.includes(p.phone));

  const once = (work: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(true);
    await work().catch((e) => setNote(String(e)));
    setBusy(false);
  };
  const ask = once(async () => {
    setNote('');
    const problem = await onAsk();
    if (problem) setNote(`Your iPhone said: ${problem}`);
  });
  const test = once(async () => {
    setResult('');
    const went = await sendDirect(TEST_TEXT, ready.map((p) => p.phone));
    setResult(ready.map((p) => `${p.name}: ${went[p.phone] ?? 'no answer'}`).join('\n'));
  });

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + (inSetup ? 24 : 8), paddingBottom: edge.bottom + 16 }}>
      {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>Let Beacon text for you</Title>
        <Words style={{ color: t.muted }}>In an emergency, your text goes out with no Send button. It is free and comes from your own number.</Words>
        <How kind={ready.length && !missing.length ? 'auto' : 'send'} />
      </View>
      {limit === 0 ? (
        <Panel><Words>This iPhone needs iOS 18.2 or newer for this. Until then, Messages opens with your text ready.</Words></Panel>
      ) : (
        <Panel style={{ gap: 12 }}>
          {people.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', gap: 12 }}>
              <Words numberOfLines={1} style={{ flex: 1, fontFamily: font.bold, fontSize: 19 }}>{p.name}</Words>
              <Words style={{ color: allowed.includes(p.phone) ? t.ink : t.muted }}>{allowed.includes(p.phone) ? 'Allowed' : 'Not yet'}</Words>
            </View>
          ))}
          {people.length > limit && <Words style={{ color: t.problem }}>Apple lets Beacon text {limit} people by itself. The first {limit} on your list are used, and Messages opens for the rest.</Words>}
          {missing.length > 0 ? (
            <>
              <Words>Your iPhone asks about each person. Tap <Words style={{ fontFamily: font.bold }}>Allow</Words> every time.</Words>
              <Button label={busy ? 'Asking' : 'Allow texts'} color={amber} ink={forest} onPress={ask} />
            </>
          ) : people.length > 0 && <Words>Done. Beacon can text {joinNames(people)}.</Words>}
          {!!note && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{note}</Words>}
        </Panel>
      )}
      {ready.length > 0 && (
        <>
          <Panel style={{ gap: 10 }}>
            <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Just say it</Words>
            <Words style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 29 }}>"{SAY}"</Words>
            <Words style={{ color: t.muted }}>Say the word Beacon, so Siri knows which app you mean. Made to work while your phone is locked.</Words>
          </Panel>
          <Panel style={{ gap: 10 }}>
            <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Try it</Words>
            <Words>These send real texts that say it is only a test. Tell your people first.</Words>
            <Button label={busy ? 'Sending' : 'Test the button'} outline={t.outline} onPress={test} />
            {!!result && <Words accessibilityLiveRegion="polite">{result}</Words>}
            <Button label="Test with Siri" outline={t.outline} onPress={() => { makeSiriATest(true); setSiriTest(true); }} />
            {siriTest && <Words accessibilityLiveRegion="polite">Ready for {TEST_MINUTES} minutes. Lock your phone and say "{SAY}". Then come back here.</Words>}
            {!!lastSiriSend(60 * 60_000) && <Words>Last time with Siri: {lastSiriSend(60 * 60_000)!.note}</Words>}
          </Panel>
        </>
      )}
    </ScrollView>
  );
}
