import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PAGE_WIDTH, useOnDevice, useTheme } from './theme';
import { IconButton, Title } from './ui';

export function Page({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const onDevice = useOnDevice();
  if (!onDevice) return null;
  const column = { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' } as const;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.table }}>
      <View style={{ backgroundColor: t.book, paddingTop: insets.top, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <View style={[column, { flexDirection: 'row', alignItems: 'center', padding: 4 }]}>
          <IconButton icon="close" label="Close" color={t.onBook} onPress={onClose} />
          <Title size={26} color={t.onBook} aria-level={1} style={{ flex: 1 }}>{title}</Title>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[column, { padding: 16, gap: 16, paddingBottom: 32 }]}>
        {children}
      </ScrollView>
      {footer && <View style={[column, { padding: 16, paddingBottom: 16 + insets.bottom, gap: 10 }]}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}
