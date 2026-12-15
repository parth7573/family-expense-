import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

export const appTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 16,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#006D68',
    onPrimary: '#FFFFFF',
    primaryContainer: '#B5F1E9',
    onPrimaryContainer: '#00201D',
    secondary: '#526B67',
    background: '#F5F8F7',
    surface: '#FFFFFF',
    surfaceVariant: '#E8EFED',
    onSurface: '#172321',
    onSurfaceVariant: '#42514E',
    outline: '#73817E',
  },
};
