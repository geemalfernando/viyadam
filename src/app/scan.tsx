import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Buddy } from '@/components/Buddy';
import { PAGE_WIDTH, useOnDevice, WIDE, YELLOW } from '@/components/theme';
import { Button, Icon, IconButton, Title, Txt, type IconName } from '@/components/ui';
import { useReduceMotion } from '@/components/useReduceMotion';
import { Viewfinder } from '@/components/Viewfinder';
import type { CameraProblem, ViewfinderHandle } from '@/components/viewfinderTypes';
import { actions, categoryModel, takePendingPhoto } from '@/data/store';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { readBill } from '@/ml/readBill';
import { billToDrafts } from '@/ml/toDrafts';

const NIGHT = '#0C1030';
const WHITE = '#FFFFFF';
const SOFT = '#CDD4FF';

export default function Scan() {
  return useOnDevice() ? <Scanner /> : null;
}

function Scanner() {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  const camera = useRef<ViewfinderHandle>(null);
  const open = useRef(true);
  // Computers have bills as files more often than in front of the webcam, so they start with choosing.
  const [live, setLive] = useState(!(Platform.OS === 'web' && wide));
  const [ready, setReady] = useState(false);
  const [hasLight, setHasLight] = useState(false);
  const [light, setLight] = useState(false);
  const [blocked, setBlocked] = useState<CameraProblem | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function read(uri: string) {
    setPhoto(uri);
    setProblem(null);
    setReading(true);
    setLight(false);
    try {
      const rows = await readBill(uri);
      if (!open.current) return;
      const bill = billToDrafts(rows, dayKey(new Date()), categoryModel());
      if (!bill) {
        setProblem('I could not find the total. Try again in good light, with the whole bill inside the frame.');
        return;
      }
      actions.setDrafts([bill.draft], bill.hint, bill.items, uri);
      router.replace('/review');
    } catch (error) {
      console.error('Could not read the bill', error);
      if (open.current) setProblem('I could not read this photo. Try another one.');
    } finally {
      if (open.current) setReading(false);
    }
  }

  async function shoot() {
    try {
      const uri = await camera.current?.take();
      if (uri) await read(uri);
    } catch {
      setProblem('The camera did not take the photo. Try again.');
    }
  }

  async function choose() {
    setProblem(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (!result.canceled) await read(result.assets[0].uri);
    } catch {
      setProblem('Your photos did not open. Try again.');
    }
  }

  function again() {
    setPhoto(null);
    setProblem(null);
    setReady(false);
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

  const showCamera = live && !blocked && !photo;
  return (
    <View style={{ flex: 1, backgroundColor: NIGHT }}>
      <StatusBar style="light" />
      {showCamera && (
        <Viewfinder
          ref={camera}
          light={light}
          onReady={(info) => {
            setReady(true);
            setHasLight(info.hasLight);
          }}
          onProblem={setBlocked}
        />
      )}
      {photo && <Image source={{ uri: photo }} accessibilityLabel="Your bill photo" resizeMode="contain" style={[StyleSheet.absoluteFill, { opacity: reading ? 0.75 : 0.35 }]} />}

      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 8 }}>
          <Dark><IconButton icon="close" label="Close" color={WHITE} onPress={goBack} /></Dark>
          {showCamera && hasLight && (
            <Dark><IconButton icon={light ? 'flashlight' : 'flashlight-off'} label={light ? 'Turn the light off' : 'Turn the light on'} color={light ? YELLOW : WHITE} onPress={() => setLight(!light)} /></Dark>
          )}
        </View>

        {showCamera && (
          <>
            <Frame />
            <View style={{ alignItems: 'center', paddingVertical: 14 }}>
              <View style={{ backgroundColor: 'rgba(12, 16, 48, 0.72)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 }}>
                <Txt color={WHITE}>{ready ? 'Fit the whole bill inside' : 'Opening the camera…'}</Txt>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 12, paddingBottom: 20 }}>
              <Side icon="image" name="My photos" onPress={() => void choose()} />
              <Pressable
                role="button"
                accessibilityLabel="Take the photo"
                aria-disabled={!ready}
                disabled={!ready}
                onPress={() => void shoot()}
                style={({ pressed }) => ({
                  width: 88, height: 88, borderRadius: 44, borderWidth: 5, borderColor: WHITE, alignItems: 'center', justifyContent: 'center',
                  opacity: ready ? 1 : 0.4, transform: [{ scale: pressed ? 0.92 : 1 }],
                })}>
                <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: YELLOW }} />
              </Pressable>
              <Side icon="keyboard-outline" name="Type it" onPress={() => router.replace('/add')} />
            </View>
          </>
        )}

        {reading && (
          <>
            <Sweep />
            <Panel mood="happy" title="Reading your bill…" note="Looking for the shop, the date and the total." />
          </>
        )}

        {photo && !reading && problem && (
          <>
            <View style={{ flex: 1 }} />
            <Panel mood="worried" title="Hmm, that one is hard to read" note={problem}>
              <Button kind="yellow" icon="camera" label="Try again" onPress={again} />
              <Button kind="outline" icon="keyboard-outline" label="Type it instead" onPress={() => router.replace('/add')} />
            </Panel>
          </>
        )}

        {!showCamera && !photo && (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Panel
              mood="hello"
              title={blocked === 'blocked' ? 'I can’t see yet' : blocked === 'missing' ? 'I can’t find a camera' : 'Show me the bill'}
              note={
                problem ??
                (blocked === 'blocked'
                  ? 'The camera is turned off for this app. Allow it in your phone or browser settings, or choose a photo you already have.'
                  : 'Choose a photo of a bill. I will find the shop, date and total for you.')
              }>
              <Button kind="yellow" icon="image" label="Choose a photo" onPress={() => void choose()} />
              {!live && <Button kind="outline" icon="camera" label="Use the camera" onPress={() => setLive(true)} />}
              <Button kind="outline" icon="keyboard-outline" label="Type it instead" onPress={() => router.replace('/add')} />
            </Panel>
          </View>
        )}
      </View>
    </View>
  );
}

/** Keeps white icons readable on top of any camera picture. */
function Dark({ children }: { children: React.ReactNode }) {
  return <View style={{ backgroundColor: 'rgba(12, 16, 48, 0.6)', borderRadius: 24 }}>{children}</View>;
}

function Side({ icon, name, onPress }: { icon: IconName; name: string; onPress: () => void }) {
  return (
    <Pressable role="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => ({ width: 92, alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(12, 16, 48, 0.72)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={WHITE} />
      </View>
      <View style={{ backgroundColor: 'rgba(12, 16, 48, 0.72)', borderRadius: 10, paddingHorizontal: 8 }}>
        <Txt size={15} color={WHITE}>{name}</Txt>
      </View>
    </Pressable>
  );
}

/** Four corners in the shape of a bill. */
function Frame() {
  const corner = { position: 'absolute', width: 44, height: 44, borderColor: YELLOW } as const;
  return (
    <View aria-hidden pointerEvents="none" style={{ flex: 1, marginHorizontal: 40, marginTop: 8 }}>
      <View style={[corner, { left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5, borderTopLeftRadius: 22 }]} />
      <View style={[corner, { right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5, borderTopRightRadius: 22 }]} />
      <View style={[corner, { left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5, borderBottomLeftRadius: 22 }]} />
      <View style={[corner, { right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5, borderBottomRightRadius: 22 }]} />
    </View>
  );
}

/** A line that moves over the photo while we read it. */
function Sweep() {
  const reduce = useReduceMotion();
  const [at] = useState(() => new Animated.Value(0));
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const step = (toValue: number) => Animated.timing(at, { toValue, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [at, reduce]);
  return (
    <View aria-hidden pointerEvents="none" onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={{ flex: 1, marginHorizontal: 24 }}>
      {!reduce && (
        <Animated.View style={{ height: 5, borderRadius: 3, backgroundColor: YELLOW, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, height - 5)] }) }] }} />
      )}
    </View>
  );
}

function Panel({ mood, title, note, children }: { mood: 'happy' | 'hello' | 'worried'; title: string; note: string; children?: React.ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ margin: 16, padding: 20, borderRadius: 28, backgroundColor: '#2233A6', gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Buddy mood={mood} size={88} />
        <View style={{ flex: 1, gap: 2 }}>
          <Title color={WHITE}>{title}</Title>
          <Txt size={16} color={SOFT}>{note}</Txt>
        </View>
      </View>
      {children}
    </View>
  );
}

