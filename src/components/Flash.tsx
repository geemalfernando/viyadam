import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { actions, useStore } from '@/data/store';
import { PAGE_WIDTH, YELLOW } from './theme';
import { Txt } from './ui';

const SHOW_FOR = 7000;

/** "Saved Lunch, Rs 450. Undo". So a wrong tap is never a problem. */
export function Flash() {
  const flash = useStore((s) => s.flash);
  const [failed, setFailed] = useState<number | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => actions.hideFlash(flash.id), SHOW_FOR);
    return () => clearTimeout(timer);
  }, [flash]);

  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" role="status" style={{ width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' }}>
      {flash && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#141B4D', paddingLeft: 16, margin: 12, borderRadius: 14 }}>
          <Txt color="#FFFFFF" size={16} numberOfLines={2} style={{ flex: 1, paddingVertical: 12 }}>
            {failed === flash.id ? 'That did not work. Try again.' : flash.text}
          </Txt>
          <Pressable role="button" onPress={() => void flash.undo().catch(() => setFailed(flash.id))} style={{ minHeight: 50, paddingHorizontal: 18, justifyContent: 'center' }}>
            <Txt bold color={YELLOW}>Undo</Txt>
          </Pressable>
        </View>
      )}
    </View>
  );
}
