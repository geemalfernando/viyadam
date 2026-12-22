import { SometypeMono_500Medium, SometypeMono_700Bold, useFonts } from '@expo-google-fonts/sometype-mono';
import { getPendingResultAsync } from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '@/components/theme';
import { actions, keepPendingPhoto } from '@/data/store';

export default function Layout() {
  const t = useTheme();
  useFonts({ SometypeMono_500Medium, SometypeMono_700Bold });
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
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.desk } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="month" />
        <Stack.Screen name="add" options={{ presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
