import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { Page } from '@/components/Page';
import { useTheme } from '@/components/theme';
import { Button, Notice, Sign, Txt } from '@/components/ui';
import { actions, categoryModel, takePendingPhoto } from '@/data/store';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { readBill } from '@/ml/readBill';
import { billToDrafts } from '@/ml/toDrafts';

export default function Scan() {
  const t = useTheme();
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const open = useRef(true);

  async function read(uri: string) {
    setPhoto(uri);
    setProblem(null);
    setBusy(true);
    try {
      const rows = await readBill(uri);
      if (!open.current) return;
      const bill = billToDrafts(rows, dayKey(new Date()), categoryModel());
      if (!bill) {
        setProblem('We could not find the total on this photo. Try again with the whole bill flat and in good light, or type it.');
        return;
      }
      actions.setDrafts([bill.draft], bill.hint, bill.items);
      router.replace('/review');
    } catch (error) {
      console.error('Could not read the bill', error);
      if (open.current) setProblem('We could not read this photo. Try another one, or type it.');
    } finally {
      if (open.current) setBusy(false);
    }
  }

  async function pick(from: 'camera' | 'gallery') {
    setProblem(null);
    try {
      if (from === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setProblem('The camera is blocked. Allow it in your phone settings, or choose a saved photo.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
      const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) await read(result.assets[0].uri);
    } catch {
      setProblem('That did not open. Try the other button.');
    }
  }

  useEffect(() => {
    open.current = true;
    const waiting = takePendingPhoto();
    const timer = setTimeout(() => waiting && void read(waiting), 0);
    return () => {
      clearTimeout(timer);
      open.current = false;
    };
  }, []);

  return (
    <Page
      title="Read a bill"
      onClose={goBack}
      footer={
        !busy && (
          <>
            <Button icon="camera" label="Take a photo" onPress={() => void pick('camera')} />
            <Button icon="image" label="Choose a saved photo" kind="quiet" onPress={() => void pick('gallery')} />
          </>
        )
      }>
      {photo ? (
        <Image source={{ uri: photo }} accessibilityLabel="Your bill photo" resizeMode="contain" style={{ height: 380, borderRadius: 4, backgroundColor: t.wash, opacity: busy ? 0.55 : 1 }} />
      ) : (
        <View style={{ gap: 8 }}>
          <Sign bold size={30} role="heading" aria-level={2}>Lay the bill flat and fit all of it in the photo.</Sign>
          <Txt soft>We read the shop, date, items and total. The photo stays on your phone and is not saved in the app.</Txt>
        </View>
      )}
      {busy && (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={t.link} />
          <Txt bold>Reading your bill…</Txt>
        </View>
      )}
      {problem && (
        <>
          <Notice tone="bad">{problem}</Notice>
          <Button label="Type it instead" kind="quiet" onPress={() => router.replace('/add')} />
        </>
      )}
    </Page>
  );
}
