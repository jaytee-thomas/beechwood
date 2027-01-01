// The first time Beacon opens: location and recording are set up once, then every alert carries them by itself.
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RecordSettings } from '../alert';
import { askForSound } from '../sound';
import { amber, font, forest, useTheme } from '../theme';
import { Button, Lighthouse, Title, Words } from '../ui';
import { askForVideo } from '../VideoRecorder';

export function Setup({ onLocation, onRecord, onDone }: {
  onLocation: () => Promise<void>; onRecord: (change: (now: RecordSettings) => RecordSettings) => Promise<boolean>; onDone: () => void;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);

  const once = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    await work().catch(() => {});
    setBusy(false);
  };
  const record = async () => {
    const sound = await askForSound();
    const video = await askForVideo();
    await onRecord((now) => ({ ...now, sound, video }));
    onDone();
  };

  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: edge.top + 32, paddingBottom: edge.bottom + 16, justifyContent: 'space-between' }}>
      <View style={{ gap: 18 }}>
        <Lighthouse size={64} />
        <Title>{step === 1 ? 'Every alert says exactly where you are' : 'Every alert can record what happens'}</Title>
        <Words style={{ fontSize: 19, lineHeight: 27 }}>
          {step === 1
            ? 'Your phone asks about this one time. After that, your GPS location goes out by itself.'
            : 'Sound and video start by themselves and are saved on this phone. Beacon always shows when it is recording.'}
        </Words>
        {step === 1 && (
          <Words style={{ fontSize: 19, lineHeight: 27 }}>
            Tap <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Allow While Using App</Words> and keep <Words style={{ fontFamily: font.bold, fontSize: 19 }}>Precise</Words> on.
          </Words>
        )}
        {step === 2 && <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>Recording laws differ by state. Some need everyone's permission to record a private conversation.</Words>}
      </View>
      {step === 1 ? (
        <Button label="Continue" color={amber} ink={forest} onPress={() => once(async () => { await onLocation(); setStep(2); })} />
      ) : (
        <View style={{ gap: 8 }}>
          <Button label="Turn on recording" color={amber} ink={forest} onPress={() => once(record)} />
          <Button label="Not now" height={48} onPress={onDone} />
        </View>
      )}
    </View>
  );
}
