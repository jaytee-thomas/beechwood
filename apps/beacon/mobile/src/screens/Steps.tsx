// Wraps each setup screen with "Step 2 of 7" and one big button, so there is always one clear thing to do.
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { amber, forest, useTheme } from '../theme';
import { Button, Editing, LinkButton, Words } from '../ui';

export function Steps({ step, of, next, onNext, onBack, children }: {
  step: number; of: number; next: string | null; onNext: () => void; onBack: () => void; children: ReactNode;
}) {
  const t = useTheme();
  const edge = useSafeAreaInsets();
  const [editing, setEditing] = useState(0);
  const count = useCallback((change: 1 | -1) => setEditing((n) => n + change), []);
  return (
    <Editing.Provider value={count}>
      <View key={step} style={{ flex: 1 }}>{children}</View>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: edge.bottom + 12, gap: 6, borderTopWidth: 1, borderColor: t.ring, backgroundColor: t.ground }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }}>
          <Words style={{ color: t.muted, fontSize: 15 }}>Step {step} of {of}</Words>
          <LinkButton label="Back" name="Back a step" onPress={onBack} />
        </View>
        {editing > 0 ? <Words style={{ color: t.muted, textAlign: 'center', paddingBottom: 12 }}>Save this first, or tap Never mind.</Words>
          : next ? <Button label={next} color={amber} ink={forest} onPress={onNext} />
          : <Words style={{ color: t.muted, textAlign: 'center', paddingBottom: 12 }}>Add one person to go on.</Words>}
      </View>
    </Editing.Provider>
  );
}
