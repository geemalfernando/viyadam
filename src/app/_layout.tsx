import { useFonts } from 'expo-font';
import { getPendingResultAsync } from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { FONTS } from '@/components/fonts';
import { useTheme } from '@/components/theme';
import { actions, keepPendingPhoto } from '@/data/store';

export default function Layout() {
  const t = useTheme();
  useFonts(FONTS);
  useEffect(() => {
    void actions.load();
    if (Platform.OS !== 'android') return;
    getPendingResultAsync()
      .then((result) => {
        if (!result || !('assets' in result) || !result.assets?.[0]) return;
        keepPendingPhoto(result.assets[0].uri);
        router.push('/scan');
      })
      .catch(() => {});
  }, []);

  return (
    <>
      {/* The top of every screen is blue. */}
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.table } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="month" />
        <Stack.Screen name="add" options={{ presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="speak" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
