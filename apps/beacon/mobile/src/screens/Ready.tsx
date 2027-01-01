// The last step of setup: exactly what one press does, grouped by how it goes out.
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { joinNames, recordingLabel, type Person, type RecordSettings } from '../alert';
import { APPS, type OutletSettings } from '../outlets';
import type { LocationAccess } from '../phone';
import { font, useTheme } from '../theme';
import { How, Panel, Title, Words } from '../ui';

export function Ready({ people, byServer, byShortcut, connected, clipsTo, outlets, record, access, words }: {
  people: Person[]; byServer: boolean; byShortcut: boolean; connected: string[]; clipsTo: string; words: string; outlets: OutletSettings; record: RecordSettings; access: LocationAccess;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const apps = APPS.filter((a) => outlets.apps.includes(a.id));
  const groups: { how: Parameters<typeof How>[0]['kind']; lines: string[] }[] = [
    { how: 'auto', lines: [access === 'on' ? 'Your exact GPS location goes in every message' : '', record.sound || record.video ? `Records ${recordingLabel(record)} on this phone` : '', (record.sound || record.video) && record.send && clipsTo ? `Sends the recording to ${clipsTo} as it happens` : '', byServer ? `Texts and calls ${joinNames(people)}` : byShortcut ? `Texts ${joinNames(people)}` : '', byServer && outlets.emails.length ? `Emails ${outlets.emails.map((e) => e.name).join(', ')}` : '', ...connected] },
    { how: 'send', lines: byServer ? [] : [people.length && !byShortcut ? `One text to ${joinNames(people)}` : '', outlets.emails.length ? `One email to ${outlets.emails.map((e) => e.name).join(', ')}` : ''] },
    { how: 'tap', lines: apps.filter((a) => !a.copies).map((a) => a.name) },
    { how: 'paste', lines: [...apps.filter((a) => a.copies).map((a) => a.name), ...outlets.sites.map((s) => s.name)] },
    { how: 'call', lines: ['911', ...outlets.numbers.map((n) => n.name)] },
  ];
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 14, paddingTop: edge.top + 24, paddingBottom: 16 }}>
      <View style={{ paddingHorizontal: 8, gap: 8 }}>
        <Title>What one press does</Title>
        <Words style={{ color: t.muted }}>You can change any of this from the home screen.</Words>
      </View>
      {access !== 'on' && <Words style={{ color: t.problem, paddingHorizontal: 8 }}>Your exact location is off. Turn it on from the home screen.</Words>}
      {groups.map((g) => ({ ...g, lines: g.lines.filter(Boolean) })).filter((g) => g.lines.length).map((g) => (
        <Panel key={g.how} style={{ gap: 6 }}>
          <How kind={g.how} />
          {g.lines.map((l) => <Words key={l} style={{ fontFamily: font.bold }}>{l}</Words>)}
        </Panel>
      ))}
      <Panel style={{ gap: 6 }}>
        <Words accessibilityRole="header" style={{ fontFamily: font.bold }}>What your people will read</Words>
        <Words style={{ color: t.muted }}>It comes from you, and looks like this:</Words>
        <Words>{words}</Words>
      </Panel>
    </ScrollView>
  );
}
