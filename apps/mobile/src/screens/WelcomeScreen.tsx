import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { AppCard, Logo, PrimaryButton, ScreenContainer, TextButton } from '../components/ui';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';
import { appColors, componentSizes, iconSizes, spacing, typography } from '../theme/theme';

type Props = CompositeScreenProps<
  NativeStackScreenProps<AuthStackParamList, 'Welcome'>,
  NativeStackScreenProps<RootStackParamList, 'Auth'>
>;

const benefits = [
  { icon: 'account-group-outline' as const, label: 'welcome.benefitExpenses' },
  { icon: 'chart-box-outline' as const, label: 'welcome.benefitReports' },
  { icon: 'folder-lock-outline' as const, label: 'welcome.benefitDocuments' },
];

export function WelcomeScreen({ navigation }: Props) {
  const { t } = useTranslation();

  return (
    <ScreenContainer hero scroll={false}>
      <LinearGradient
        colors={[appColors.primary, appColors.heroBottom]}
        style={styles.gradient}
      >
        <View style={styles.brand}>
          <Logo size={88} />
          <Text style={styles.appName}>{t('app.name')}</Text>
          <Text style={styles.tagline}>{t('welcome.tagline')}</Text>
        </View>
        <AppCard style={styles.card}>
          {benefits.map(({ icon, label }) => (
            <View key={label} style={styles.benefit}>
              <MaterialCommunityIcons
                name={icon}
                size={iconSizes.medium}
                color={appColors.primary}
              />
              <Text style={styles.benefitText}>{t(label)}</Text>
            </View>
          ))}
          <PrimaryButton
            label={t('welcome.getStarted')}
            onPress={() => navigation.navigate('Register')}
          />
          <TextButton
            label={t('welcome.alreadyHaveAccount')}
            onPress={() => navigation.navigate('Login')}
            style={styles.loginButton}
          />
        </AppCard>
      </LinearGradient>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1, justifyContent: 'space-between', padding: spacing.xl },
  brand: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  appName: { color: appColors.surface, fontSize: typography.hero, fontWeight: '800' },
  tagline: {
    color: appColors.heroText,
    fontSize: typography.subtitle,
    lineHeight: typography.subtitle + spacing.md,
    textAlign: 'center',
  },
  card: { gap: spacing.lg },
  benefit: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  benefitText: {
    flexShrink: 1,
    color: appColors.text,
    fontSize: typography.body,
    textAlign: 'center',
  },
  loginButton: { alignSelf: 'center' },
});
