import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

/**
 * Calm greys for the page, so the numbers and the category colours stand out.
 *   book (carbon blue)  the main card and the main buttons
 *   pink                not happened yet: the prediction and bills still to pay
 *   yellow              only used on the blue
 */
const light = {
  table: '#F4F5F9', paper: '#FFFFFF', ink: '#161A2B', soft: '#5D6478', line: '#E0E3EB', wash: '#EDF0FB',
  book: '#2233A6', onBook: '#FFFFFF', onBookSoft: '#CDD4FF', bookLine: '#5563C9', link: '#2233A6',
  pink: '#FCE4EB', onPink: '#4A1230', pinkLine: '#D9507F', good: '#0A7350', bad: '#B3202F',
};
const dark: typeof light = {
  table: '#101218', paper: '#1A1D26', ink: '#F2F3F7', soft: '#A5ABBC', line: '#2E3340', wash: '#272C3B',
  book: '#2E43C0', onBook: '#FFFFFF', onBookSoft: '#D3DAFF', bookLine: '#5F70DB', link: '#A9B8FF',
  pink: '#43212F', onPink: '#FFDCE7', pinkLine: '#F08BAF', good: '#5FD3A6', bad: '#FF9AA5',
};
/** The same in light and dark, because they always sit on the blue. */
export const YELLOW = '#FFDF6B';
export const ON_YELLOW = '#141B4D';

export type Theme = typeof light;

const never = () => () => {};

/**
 * Web pages are built ahead of time, with light colours and the build day's date.
 * This is false for that first copy and true right after, so the real theme and date take over.
 */
export function useOnDevice(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}

export function useDark(): boolean {
  const onDevice = useOnDevice();
  return useColorScheme() === 'dark' && onDevice;
}

export function useTheme(): Theme {
  return useDark() ? dark : light;
}

/** Both fonts are made in Sri Lanka and have Sinhala letters too. */
export const FONT = 'Yaldevi_500Medium';
export const FONT_BOLD = 'Yaldevi_700Bold';
/** Stencil letters, like the painted signs on walls. Only for the name of the app. */
export const LOGO = 'StickNoBills_700Bold';
/** Round corners, the same everywhere. */
export const ROUND = 20;
export const ROUND_SMALL = 14;
export const PAGE_WIDTH = 560;
export const WIDE = 900;
