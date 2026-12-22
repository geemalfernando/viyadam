import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

/**
 * Colours come from the carbon-copy bill books used in shops here, and each one means something:
 *   book (carbon blue)  the app itself
 *   paper (white)       money already spent
 *   pink                not happened yet: the prediction and bills still to pay
 *   yellow              tap here. Only used on the blue
 */
const light = {
  table: '#EDF0F7', paper: '#FFFFFF', ink: '#141B4D', soft: '#545B86', line: '#C9CEE3', wash: '#E4E8F8',
  book: '#2233A6', onBook: '#FFFFFF', onBookSoft: '#CDD4FF', bookLine: '#5563C9', link: '#2233A6',
  pink: '#F9CBD8', onPink: '#4A1230', pinkLine: '#D9507F', bad: '#B3202F',
};
const dark: typeof light = {
  table: '#0C1030', paper: '#171D4A', ink: '#EEF0FF', soft: '#ABB2DE', line: '#3A4282', wash: '#232B66',
  book: '#2233A6', onBook: '#FFFFFF', onBookSoft: '#CDD4FF', bookLine: '#5563C9', link: '#B3BFFF',
  pink: '#5A2A48', onPink: '#FFDCE7', pinkLine: '#F08BAF', bad: '#FF9AA5',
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
