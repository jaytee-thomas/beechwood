// The privacy policy, in the app so it works without internet. Keep it the same as the one on the website.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openEmail } from '../phone';
import { font, useTheme } from '../theme';
import { Button, LinkButton, Panel, Title, Words } from '../ui';

const HELP = 'support@beechwood.ai';
const PARTS: [string, string][] = [
  ['What we collect', 'Nothing. Beacon has no account, no ads and no tracking. Beechwood has no copy of anything you put in it.'],
  ['What stays on your phone', 'Your name, phone number, notes, people, settings, locations and recordings. If you pick someone from your contacts, Beacon keeps only that name and number. Keys for connected accounts stay in your phone\'s locked storage.'],
  ['Where you are', 'Beacon uses your exact location while it is open, or when you ask Siri to tell your people, to show it to you and put it in your alerts. Your phone\'s map service, from Apple or Google, turns it into a street address.'],
  ['Who gets an alert', 'Only the people and places you choose. An alert can hold your name, phone number, notes, the time and your exact location. New locations follow while the alert is on. A public post has your location too, unless you turn that off.'],
  ['Sound and video', 'Recording happens only during an alert, and the screen says so. Clips are saved on this phone. If you connect Discord or Telegram and leave "Send clips while recording" on, clips go there too.'],
  ['Other companies', 'Texts go through your phone company. Connected accounts, social apps and email follow their own privacy rules, and they keep what you send them. We can\'t delete it for you.'],
  ['Children', 'Beacon is not made for children under 13.'],
  ['Changes', 'If this changes, the new policy will be here and on our website.'],
];

export function Privacy({ onErase, onBack }: { onErase: () => Promise<boolean>; onBack: () => void }) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>
      <View style={{ paddingHorizontal: 8 }}><Title>Privacy</Title></View>
      <Panel style={{ gap: 14 }}>
        {PARTS.map(([name, words]) => (
          <View key={name} style={{ gap: 2 }}>
            <Words accessibilityRole="header" style={{ fontFamily: font.bold }}>{name}</Words>
            <Words style={{ color: t.muted }}>{words}</Words>
          </View>
        ))}
        <LinkButton label={`Questions? ${HELP}`} onPress={() => openEmail([HELP], 'Beacon privacy', '')} />
      </Panel>
      <Panel style={{ gap: 10 }}>
        <Words accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 19 }}>Erase everything</Words>
        <Words style={{ color: t.muted }}>Removes your people, settings, connected accounts and recordings from this phone. Do this before you delete the app, because a phone can keep account keys after an app is gone.</Words>
        {sure ? (
          <>
            <Words style={{ color: t.problem }}>This can't be undone. Share any recording you need first.</Words>
            <Button label="Erase it all" color="#C9321A" ink="#FFFFFF" onPress={async () => { if (!(await onErase())) setProblem("Your phone couldn't erase everything. Try again."); }} />
            <Button label="Keep it" outline={t.outline} onPress={() => setSure(false)} />
          </>
        ) : <Button label="Erase everything" height={52} outline={t.outline} onPress={() => setSure(true)} />}
        {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem }}>{problem}</Words>}
      </Panel>
    </ScrollView>
  );
}
