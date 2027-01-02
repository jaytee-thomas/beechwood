import { useColorScheme } from 'react-native';

export const amber = '#FFB52E';
export const forest = '#0B1F17';
export const paper = '#F3F7EF';

const dark = {
  isDark: true, ground: forest, ink: paper, muted: '#B4C6BA', panel: '#17342A',
  ring: '#2A4A3D', chip: '#2A4A3D', outline: '#6B8D7D', beam: amber, problem: '#FFB9A8',
};
const light: typeof dark = {
  isDark: false, ground: '#F1F5EE', ink: forest, muted: '#46594F', panel: '#FFFFFF',
  ring: '#D3DED2', chip: '#DDE8DC', outline: '#6B7F74', beam: '#E08A00', problem: '#A32410',
};
export type Theme = typeof dark;
export const useTheme = (): Theme => (useColorScheme() === 'light' ? light : dark);

export const font = {
  regular: 'Archivo_500Medium',
  bold: 'Archivo_700Bold',
  heavy: 'Archivo_800ExtraBold',
};
