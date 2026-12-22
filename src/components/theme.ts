import { useColorScheme } from 'react-native';

/** Colours come from the bill books used in shops here: white top copy, blue carbon ink. */
const light = {
  desk: '#DDE5EE', paper: '#FFFFFF', ink: '#14213D', soft: '#56637D', line: '#B8C4D6',
  carbon: '#2742C8', onCarbon: '#FFFFFF', wash: '#EBF0FB', good: '#0A7350', warn: '#A84B00', bad: '#B3212F',
};
const dark: typeof light = {
  desk: '#0D1424', paper: '#18223A', ink: '#EAF0FC', soft: '#9FADC8', line: '#3A486A',
  carbon: '#8EA2FF', onCarbon: '#0D1424', wash: '#22304F', good: '#5FD3A6', warn: '#FFB169', bad: '#FF8E96',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Numbers use a mono font so prices line up like on a printed bill. */
export const MONO = 'SometypeMono_500Medium';
export const MONO_BOLD = 'SometypeMono_700Bold';
export const PAGE_WIDTH = 560;
