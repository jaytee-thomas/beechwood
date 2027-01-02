// Small building blocks that every screen shares.
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { font, forest, useTheme } from './theme';

/** Setup hides its Next button while something typed isn't saved yet, so nothing gets lost. */
export const Editing = createContext<(change: 1 | -1) => void>(() => {});
export function useEditing(open: boolean) {
  const count = useContext(Editing);
  useEffect(() => {
    if (!open) return;
    count(1);
    return () => count(-1);
  }, [open, count]);
}

export function Words({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.4} {...rest} style={[{ color: t.ink, fontFamily: font.regular, fontSize: 17, lineHeight: 24 }, style]} />;
}

export function Title({ children, center }: { children: ReactNode; center?: boolean }) {
  return (
    <Words accessibilityRole="header" maxFontSizeMultiplier={1.25} style={[styles.title, center && { textAlign: 'center' }]}>
      {children}
    </Words>
  );
}

export function Button(props: {
  label: string; onPress: () => void; color?: string; ink?: string; outline?: string;
  height?: number; size?: number; hint?: string; name?: string; style?: StyleProp<ViewStyle>;
}) {
  const { label, onPress, color = 'transparent', ink, outline, height = 60, size = 18, hint, name, style } = props;
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={name ?? label} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { minHeight: height, backgroundColor: color, borderColor: outline ?? 'transparent', borderWidth: outline ? 2 : 0, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      <Words maxFontSizeMultiplier={1.25} style={{ color: ink ?? t.ink, fontFamily: font.heavy, fontSize: size, lineHeight: size * 1.25, textAlign: 'center' }}>
        {label}
      </Words>
    </Pressable>
  );
}

export function LinkButton({ label, name, onPress }: { label: string; name?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} onPress={onPress} style={styles.link}>
      <Words style={{ fontFamily: font.bold, fontSize: 16, textDecorationLine: 'underline' }}>{label}</Words>
    </Pressable>
  );
}

export function Switcher({ label, detail, how, on, onChange }: { label: string; detail: string; how?: ReactNode; on: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(!on)} style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <Words style={{ fontFamily: font.bold, fontSize: 19 }}>{label}</Words>
        <Words style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{detail}</Words>
        {how && <View style={{ marginTop: 6 }}>{how}</View>}
      </View>
      <View style={[styles.track, { borderColor: on ? t.beam : t.outline, backgroundColor: on ? t.beam : 'transparent', alignItems: on ? 'flex-end' : 'flex-start' }]}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? forest : t.outline }} />
      </View>
    </Pressable>
  );
}

const HOW = { auto: 'Sends by itself', send: 'You tap Send', tap: 'You tap once', paste: 'You paste and post', call: 'You tap to call' };
/** Says plainly how something goes out, so nobody counts on more than it does. */
export function How({ kind }: { kind: keyof typeof HOW }) {
  const t = useTheme();
  const auto = kind === 'auto';
  return (
    <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: auto ? t.beam : t.chip }}>
      <Words style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: auto ? forest : t.ink }}>{HOW[kind]}</Words>
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.panel, { backgroundColor: t.panel }, style]}>{children}</View>;
}

export function Initial({ name, size = 48 }: { name: string; size?: number }) {
  const t = useTheme();
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }}>
      <Words allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: 19 }}>{Array.from(name)[0]?.toUpperCase()}</Words>
    </View>
  );
}

export function Lighthouse({ size }: { size: number }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M9 12 L16 5 L23 12 Z" fill={t.ink} />
      <Rect x="11" y="14" width="10" height="8" fill={t.beam} />
      <Path d="M23 15 L46 7 V29 L23 21 Z" fill={t.beam} />
      <Path d="M7 24 H25 V27 H7 Z M10.4 29 H21.6 L22.6 34 H9.4 Z M8.9 36.5 H23.1 L24.6 44 H7.4 Z" fill={t.ink} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.bold, fontSize: 34, lineHeight: 40 },
  button: { borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  link: { minWidth: 48, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 10 },
  track: { width: 54, height: 32, borderRadius: 16, borderWidth: 2, padding: 3 },
  panel: { borderRadius: 24, paddingHorizontal: 18, paddingVertical: 16 },
});
