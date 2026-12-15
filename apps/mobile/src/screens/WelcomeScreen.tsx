import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';

type Props = CompositeScreenProps<
  NativeStackScreenProps<AuthStackParamList, 'Welcome'>,
  NativeStackScreenProps<RootStackParamList, 'Auth'>
>;

export function WelcomeScreen({ navigation }: Props) {
  const { t } = useTranslation();

  return (
    <Surface style={styles.container}>
      <View style={styles.content}>
        <Text variant="labelLarge" style={styles.eyebrow}>
          {t('app.name')}
        </Text>
        <Text variant="headlineLarge" style={styles.title}>
          {t('app.welcomeTitle')}
        </Text>
        <Text variant="bodyLarge" style={styles.description}>
          {t('app.welcomeDescription')}
        </Text>
        <Button mode="contained" onPress={() => navigation.navigate('Login')} style={styles.button}>
          {t('app.login')}
        </Button>
        <Button
          mode="outlined"
          onPress={() => navigation.navigate('Register')}
          style={styles.button}
        >
          {t('app.register')}
        </Button>
        <Button mode="text" onPress={() => navigation.getParent()?.navigate('Main')}>
          {t('app.preview')}
        </Button>
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: '#F5F8F7' },
  content: { gap: 16 },
  eyebrow: { color: '#006D68', letterSpacing: 0.5 },
  title: { color: '#172321', fontWeight: '700' },
  description: { color: '#42514E', lineHeight: 27, marginBottom: 16 },
  button: { borderRadius: 14 },
});
