import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APPS, EMAIL_IDEAS, MAX_EMAILS, checkEmail, checkLink, checkSite, type AppOutlet, type OutletSettings } from '../outlets';
import { font, useTheme } from '../theme';
import { Button, How, LinkButton, Panel, Switcher, Title, Words, useEditing } from '../ui';
import { AddList } from './AddList';

const NOT_SAVED = "Your phone couldn't save that. Free up some space and try again.";

export function Outlets({ settings, onSave, onBack, inSetup }: {
  settings: OutletSettings; onSave: (change: (now: OutletSettings) => OutletSettings) => Promise<boolean>; onBack: () => void; inSetup?: boolean;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [link, setLink] = useState<{ app: AppOutlet; url: string } | null>(null);
  const [problem, setProblem] = useState('');
  useEditing(!!link);
  const line = { borderTopWidth: 1, borderColor: t.ring };

  const store = async (change: (now: OutletSettings) => OutletSettings) => {
    const wrong = (await onSave(change)) ? '' : NOT_SAVED;
    setProblem(wrong);
    return wrong;
  };
  const flip = (id: AppOutlet, on: boolean) => store((now) => ({ ...now, apps: on ? [...now.apps, id] : now.apps.filter((a) => a !== id) }));
  const saveLink = async () => {
    if (!link) return;
    const url = link.url.trim() ? checkLink(link.url) : undefined;
    if (url === null) return setProblem('Enter a full web address, like facebook.com/groups/name.');
    if (!(await store((now) => ({ ...now, links: { ...now.links, [link.app]: url } })))) setLink(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, gap: 18, paddingTop: edge.top + 8, paddingBottom: edge.bottom + 16 }}>
        {!inSetup && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8 }}><LinkButton label="Back" onPress={onBack} /></View>}
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <Title>Social media and email</Title>
          <Words style={{ color: t.muted }}>Turn on every one you use. After your alert, one button opens them one after another. These companies make you tap Post yourself.</Words>
        </View>
        {!!problem && <Words accessibilityLiveRegion="assertive" style={{ color: t.problem, paddingHorizontal: 8 }}>{problem}</Words>}
        <Panel style={{ paddingVertical: 4 }}>
          {APPS.map((a, i) => {
            const on = settings.apps.includes(a.id);
            return (
              <View key={a.id} style={i > 0 && line}>
                <Switcher label={a.name} detail={a.how} how={<How kind={a.copies ? 'paste' : 'tap'} />} on={on} onChange={(next) => flip(a.id, next)} />
                {on && a.copies && (link?.app === a.id ? (
                  <View style={{ gap: 8, paddingBottom: 12 }}>
                    <TextInput accessibilityLabel={`Link to your ${a.name} page or group`} placeholder="Link to your page or group" placeholderTextColor={t.muted} value={link.url} onChangeText={(url) => setLink({ ...link, url })}
                      keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={300}
                      style={{ fontFamily: font.regular, fontSize: 18, minHeight: 52, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, color: t.ink, borderColor: t.outline, backgroundColor: t.ground }} />
                    <Button label="Save link" height={48} size={17} outline={t.outline} onPress={saveLink} />
                  </View>
                ) : (
                  <View style={{ alignItems: 'flex-start' }}>
                    <LinkButton label={settings.links[a.id] ? 'Change the page or group it opens' : 'Open a certain page or group'} name={`Set the ${a.name} page or group`} onPress={() => setLink({ app: a.id, url: settings.links[a.id] ?? '' })} />
                  </View>
                ))}
              </View>
            );
          })}
        </Panel>
        <AddList
          title="Any other place" about="A community group, a forum, a tip line. Beacon copies your words and opens the page." how={<How kind="paste" />}
          rows={settings.sites.map((s) => ({ id: s.id, name: s.name, detail: s.url }))} add="Add a website or app page" valueLabel="Web address" keyboard="url"
          onAdd={async ({ name, value }) => {
            const ok = checkSite({ name, url: value }, settings.sites);
            return ok.ok ? store((now) => ({ ...now, sites: [...now.sites, { id: `site-${Date.now()}`, name: ok.name, url: ok.url }] })) : ok.problem;
          }}
          onRemove={(id) => store((now) => ({ ...now, sites: now.sites.filter((s) => s.id !== id) }))}
        />
        <AddList
          title="Email" about="One email goes to all of them, with your location. You tap Send once." how={<How kind="send" />} max={MAX_EMAILS}
          rows={settings.emails.map((e) => ({ id: e.id, name: e.name, detail: e.address }))} ideas={EMAIL_IDEAS} add="Add an email" valueLabel="Email address" keyboard="email-address"
          onAdd={async ({ name, value }) => {
            const ok = checkEmail({ name, address: value }, settings.emails);
            return ok.ok ? store((now) => ({ ...now, emails: [...now.emails, { id: `email-${Date.now()}`, name: ok.name, address: ok.address }] })) : ok.problem;
          }}
          onRemove={(id) => store((now) => ({ ...now, emails: now.emails.filter((e) => e.id !== id) }))}
        />
        <Panel style={{ paddingVertical: 4 }}>
          <Switcher
            label="Show my location in public posts" on={settings.publicLocation}
            detail="Anyone who sees the post will know where you are. Turn this off if someone might be looking for you."
            onChange={(publicLocation) => store((now) => ({ ...now, publicLocation }))}
          />
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
