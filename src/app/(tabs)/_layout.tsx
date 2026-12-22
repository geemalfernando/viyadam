import { Tabs } from 'expo-router';

import { useWide } from '@/components/screen';
import { TabBar } from '@/components/TabBar';
import { useOnDevice, useTheme } from '@/components/theme';

export default function TabsLayout() {
  const t = useTheme();
  const wide = useWide();
  const onDevice = useOnDevice();
  return (
    <Tabs
      tabBar={() => (onDevice ? <TabBar /> : null)}
      screenOptions={{ headerShown: false, tabBarPosition: wide && onDevice ? 'left' : 'bottom', sceneStyle: { backgroundColor: t.table } }}>
      <Tabs.Screen name="month" />
      <Tabs.Screen name="expenses" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="budget" />
    </Tabs>
  );
}
