import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native-paper';
import { HeaderHero, PrimaryButton, ScreenContainer, TextButton } from '../components/ui';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';
import { appColors, spacing } from '../theme/theme';

type Props = CompositeScreenProps<
  NativeStackScreenProps<AuthStackParamList, 'Welcome'>,
  NativeStackScreenProps<RootStackParamList, 'Auth'>
>;

export function WelcomeScreen({ navigation }: Props) {
  const { t } = useTranslation();

  return (
    <ScreenContainer hero>
      <HeaderHero title={t('app.welcomeTitle')} subtitle={t('app.welcomeDescription')}>
        <Text variant="titleLarge" style={{ color: appColors.primary, marginBottom: spacing.sm }}>
          {t('app.name')}
        </Text>
        <PrimaryButton label={t('app.login')} onPress={() => navigation.navigate('Login')} />
        <TextButton
          label={t('app.register')}
          onPress={() => navigation.navigate('Register')}
          style={{ alignSelf: 'center' }}
        />
      </HeaderHero>
    </ScreenContainer>
  );
}
