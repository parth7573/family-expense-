import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Surface, Text } from 'react-native-paper';

interface PlaceholderScreenProps {
  titleKey: 'app.home' | 'app.transactions' | 'app.addExpense' | 'app.reports' | 'app.profile';
}

export function PlaceholderScreen({ titleKey }: PlaceholderScreenProps) {
  const { t } = useTranslation();

  return (
    <Surface style={styles.container}>
      <View style={styles.card}>
        <Text variant="headlineMedium" style={styles.title}>
          {t(titleKey)}
        </Text>
        <Text variant="bodyLarge" style={styles.description}>
          {t('app.placeholderDescription')}
        </Text>
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F5F8F7' },
  card: {
    minHeight: 160,
    justifyContent: 'center',
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  title: { color: '#172321', fontWeight: '700' },
  description: { color: '#42514E', lineHeight: 24 },
});
