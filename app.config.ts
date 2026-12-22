import type { ExpoConfig } from 'expo/config';

import { version } from './package.json';

// 1.2.3 -> 10203. Android only accepts an update when this number goes up.
const [major, minor, patch] = version.split('.').map(Number);

const config: ExpoConfig = {
  name: 'Viyadam',
  slug: 'viyadam',
  scheme: 'viyadam',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#EDF0F7',
  ios: { bundleIdentifier: 'com.geemalfernando.viyadam', supportsTablet: true },
  android: {
    package: 'com.geemalfernando.viyadam',
    versionCode: major * 10000 + minor * 100 + patch,
    // Expenses should stay on the phone, so they are not copied into Google's app backup.
    allowBackup: false,
    // Only the developer menu needs this one.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
    adaptiveIcon: { backgroundColor: '#2233A6', foregroundImage: './assets/android-icon-foreground.png', monochromeImage: './assets/android-icon-monochrome.png' },
  },
  web: { output: 'static', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-font',
    'expo-sharing',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 160, backgroundColor: '#2233A6' }],
    // Do not set microphonePermission to false here. On Android that removes the mic for voice entry too.
    ['expo-camera', { cameraPermission: 'Viyadam uses the camera to read your bills.', barcodeScannerEnabled: false }],
    ['expo-image-picker', { cameraPermission: 'Viyadam uses the camera to read your bills.', photosPermission: 'Viyadam opens the bill photo you choose.' }],
    ['expo-speech-recognition', { microphonePermission: 'Viyadam listens when you tap Speak.', speechRecognitionPermission: 'Viyadam turns what you say into expenses.' }],
    // Bundled = the text model is inside the APK, so bills can be read with no internet.
    ['rn-mlkit-ocr', { ocrModels: ['latin'], ocrUseBundled: true }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
