import { router } from 'expo-router';

/** A page opened from a link has nothing behind it, so fall back to the month screen. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/month');
}
