import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COUNTDOWN_SECONDS, joinNames, secondsLeft, type Person, type Place } from '../alert';
import { amber, font, forest } from '../theme';
import { Where } from '../Where';
import { Button, Words } from '../ui';

export function Countdown({ people, auto, sendsItself, place, onDone, onCancel }: { people: Person[]; auto: string[]; sendsItself: boolean; place: Place | null; onDone: () => void; onCancel: () => void }) {
  const edge = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  // A ref changes at once, so finishing and cancelling can never both happen.
  const finished = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;

  const finish = (next: () => void) => {
    if (finished.current) return;
    finished.current = true;
    next();
  };

  useEffect(() => {
    const endsAt = Date.now() + COUNTDOWN_SECONDS * 1000;
    AccessibilityInfo.announceForAccessibility(`Your ${sendsItself ? 'alert goes out' : 'text opens'} in 3 seconds. Tap Cancel to stop.`);
    const timer = setInterval(() => {
      const now = secondsLeft(endsAt, Date.now());
      setLeft(now);
      if (now === 0) {
        clearInterval(timer);
        finish(() => done.current());
      }
    }, 100);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  }, [left]);

  const number = Math.min(340, width * 0.85, height * 0.38);
  return (
    <View style={[styles.page, { paddingTop: edge.top + 24, paddingBottom: edge.bottom + 16 }]}>
      <View>
        <Words accessibilityRole="header" maxFontSizeMultiplier={1.25} style={styles.title}>{sendsItself ? 'Sending in' : 'Text ready in'}</Words>
        <Words style={{ color: forest, fontSize: 19, lineHeight: 26, textAlign: 'center' }}>{sendsItself ? 'To' : 'For'} {joinNames(people)}</Words>
        {auto.length > 0 && <Words numberOfLines={2} style={{ color: forest, textAlign: 'center' }}>Then posts by itself to {auto.join(', ')}</Words>}
      </View>
      <Words allowFontScaling={false} style={{ color: forest, fontFamily: font.heavy, fontSize: number, lineHeight: number * 1.05, textAlign: 'center' }}>
        {Math.max(1, left)}
      </Words>
      <View style={{ gap: 12 }}>
        <View style={{ alignItems: 'center' }}><Where place={place} color={forest} /></View>
        <Button label="Cancel" height={104} size={32} color={forest} ink="#FFFFFF" onPress={() => finish(onCancel)} />
        <Button label="Skip the wait" color={amber} ink={forest} outline={forest} onPress={() => finish(onDone)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: amber, paddingHorizontal: 16, justifyContent: 'space-between' },
  title: { color: forest, fontFamily: font.bold, fontSize: 34, lineHeight: 40, textAlign: 'center' },
});
