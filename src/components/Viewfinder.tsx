import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';

import type { ViewfinderProps } from './viewfinderTypes';

/** The live camera on phones. */
export function Viewfinder({ ref, light, onReady, onProblem }: ViewfinderProps) {
  const camera = useRef<CameraView>(null);
  const [permission, ask] = useCameraPermissions();

  useEffect(() => {
    if (!permission || permission.granted) return;
    if (!permission.canAskAgain) onProblem('blocked');
    else void ask().then((answer) => !answer.granted && onProblem('blocked'));
    // Only when the answer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permission?.granted, permission?.canAskAgain]);

  useImperativeHandle(ref, () => ({
    async take() {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (!photo) throw new Error('The camera gave no photo');
      return photo.uri;
    },
  }));

  if (!permission?.granted) return null;
  return (
    <CameraView
      ref={camera}
      style={StyleSheet.absoluteFill}
      facing="back"
      enableTorch={light}
      onCameraReady={() => onReady({ hasLight: true })}
      onMountError={() => onProblem('missing')}
    />
  );
}
