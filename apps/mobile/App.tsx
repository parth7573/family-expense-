import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import './src/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { appTheme } from './src/theme/theme';

export default function App() {
  return (
    <PaperProvider theme={appTheme}>
      <NavigationContainer>
        <StatusBar style="dark" />
        <RootNavigator />
      </NavigationContainer>
    </PaperProvider>
  );
}
