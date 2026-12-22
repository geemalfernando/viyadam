import { router, type Href } from 'expo-router';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PAGE_WIDTH, useTheme } from './theme';
import { Icon, IconButton, Title, Txt, type IconName } from './ui';

/** The round + button. Everything you can add starts here. */
export function AddButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      role="button"
      accessibilityLabel="Add an expense"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center',
        backgroundColor: t.book, borderWidth: 4, borderColor: t.paper, transform: [{ scale: pressed ? 0.93 : 1 }],
      })}>
      <Icon name="plus" size={34} color={t.onBook} />
    </Pressable>
  );
}

export function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const go = (href: Href) => {
    onClose();
    router.push(href);
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable aria-hidden tabIndex={-1} onPress={onClose} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(12, 16, 48, 0.55)' }} />
        <View
          style={{
            width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', backgroundColor: t.table, borderTopLeftRadius: 28, borderTopRightRadius: 28,
            padding: 20, paddingBottom: 24 + insets.bottom, gap: 14,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Title size={21} style={{ flex: 1 }}>What did you buy?</Title>
            <View style={{ marginRight: -10 }}><IconButton icon="close" label="Close" onPress={onClose} /></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Way icon="camera" name="Photo" note="Show me the bill" onPress={() => go('/scan')} />
            <Way icon="microphone" name="Speak" note="Just tell me" onPress={() => go('/speak')} />
          </View>
          <Pressable
            role="button"
            accessibilityLabel="Type it"
            onPress={() => go('/add')}
            style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, borderRadius: 18,
              backgroundColor: t.paper, opacity: pressed ? 0.7 : 1,
            })}>
            <Icon name="keyboard-outline" color={t.link} />
            <Txt soft style={{ flex: 1 }}>Type it, like “lunch 450”</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Way({ icon, name, note, onPress }: { icon: IconName; name: string; note: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${name}. ${note}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 22, borderRadius: 18, backgroundColor: t.paper, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.wash, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <Icon name={icon} size={34} color={t.link} />
      </View>
      <Txt bold size={18}>{name}</Txt>
      <Txt soft size={15}>{note}</Txt>
    </Pressable>
  );
}
