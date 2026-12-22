import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  Avatar,
  Chip,
  CompactHero,
  CompactHeroBody,
  EmptyState,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SkeletonPlaceholder,
} from '../components/ui';
import { useAllowances } from '../hooks/useAllowances';
import type { ProfileStackParamList } from '../navigation/types';
import type { Allowance } from '../services/api/types';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, radii, spacing, typography } from '../theme/theme';
import { formatPaise } from '../utils/currency';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Allowances'>;

export function AllowancesListScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { family } = useAuth();
  const { allowances, loading, error, refresh } = useAllowances();
  const isAdmin = family?.role === 'admin';
  const locale = getLocale(i18n.language);

  return (
    <ScreenContainer scroll={false} padded={false} safeAreaTop={false}>
      <View style={styles.screen}>
        <CompactHero
          title={t('allowances.title')}
          subtitle={t('allowances.listSubtitle')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.back')}
          rightAction={
            isAdmin ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('allowances.create')}
                onPress={() => navigation.navigate('CreateAllowance')}
                style={styles.addButton}
              >
                <MaterialCommunityIcons name="plus" size={24} color={appColors.surface} />
              </Pressable>
            ) : undefined
          }
        />
        <CompactHeroBody>
          <FlatList
            data={allowances}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            refreshControl={
              <RefreshControl
                refreshing={loading && allowances.length > 0}
                onRefresh={refresh}
                tintColor={appColors.primary}
              />
            }
            ListHeaderComponent={
              isAdmin ? (
                <PrimaryButton
                  label={t('allowances.create')}
                  icon="plus"
                  onPress={() => navigation.navigate('CreateAllowance')}
                  style={styles.createButton}
                />
              ) : <View />
            }
            ListEmptyComponent={
              loading ? (
                <AppCard><SkeletonPlaceholder lines={4} /></AppCard>
              ) : error ? (
                <AppCard>
                  <Text style={styles.error}>{error}</Text>
                  <PrimaryButton label={t('common.retry')} onPress={refresh} />
                </AppCard>
              ) : (
                <AppCard>
                  <EmptyState
                    title={t('allowances.emptyTitle')}
                    description={t('allowances.emptyDescription')}
                  />
                  {isAdmin ? (
                    <PrimaryButton
                      label={t('allowances.create')}
                      icon="plus"
                      onPress={() => navigation.navigate('CreateAllowance')}
                    />
                  ) : null}
                </AppCard>
              )
            }
            ListFooterComponent={
              error && allowances.length > 0 ? (
                <View style={styles.errorFooter}>
                  <Text style={styles.error}>{error}</Text>
                  <PrimaryButton label={t('common.retry')} onPress={refresh} />
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <AllowanceRow
                allowance={item}
                locale={locale}
                translate={t}
                showMember={isAdmin}
                onPress={() =>
                  navigation.navigate('AllowanceDetail', { allowanceId: item.id })
                }
              />
            )}
          />
        </CompactHeroBody>
      </View>
    </ScreenContainer>
  );
}

function AllowanceRow({
  allowance,
  locale,
  translate,
  showMember,
  onPress,
}: {
  allowance: Allowance;
  locale: string;
  translate: (key: string) => string;
  showMember: boolean;
  onPress: () => void;
}) {
  const statusColor =
    allowance.status === 'over'
      ? appColors.danger
      : allowance.status === 'low'
        ? appColors.warning
        : appColors.success;
  const statusLabel =
    allowance.status === 'over'
      ? translate('allowances.statusOver')
      : allowance.status === 'low'
        ? translate('allowances.statusLow')
        : translate('allowances.statusOk');

  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <AppCard style={styles.allowanceCard}>
        <View style={styles.rowTop}>
          {showMember ? (
            <Avatar
              name={allowance.member.name}
              imageUri={allowance.member.profileImage}
              size="sm"
            />
          ) : null}
          <View style={styles.copy}>
            {showMember ? (
              <Text style={styles.memberName} numberOfLines={1}>
                {allowance.member.name}
              </Text>
            ) : null}
            <Text style={styles.allowanceName} numberOfLines={1}>
              {allowance.name}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {translate('allowances.spent')}: {formatPaise(allowance.spentPaise, locale)}
            </Text>
          </View>
          <View style={styles.balance}>
            <Text style={[styles.amount, { color: statusColor }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatPaise(allowance.remainingPaise, locale)}
            </Text>
            <Chip
              label={statusLabel}
              compact
              style={{
                height: componentSizes.historySearchHeight - spacing.md,
                minHeight: componentSizes.historySearchHeight - spacing.md,
                backgroundColor: appColors.surface,
                borderColor: statusColor,
              }}
              labelColor={statusColor}
            />
          </View>
        </View>
        <ProgressBar
          progress={allowance.percentUsed / 100}
          color={statusColor}
          height={spacing.sm}
        />
      </AppCard>
    </Pressable>
  );
}

function getLocale(language: string): string {
  return language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  listContent: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: componentSizes.tabBarHeight + spacing.xxl,
  },
  createButton: { marginBottom: spacing.sm },
  separator: { height: 0 },
  allowanceCard: { gap: spacing.md },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  memberName: { color: appColors.secondaryText, fontSize: typography.caption },
  allowanceName: { color: appColors.text, fontSize: typography.body, fontWeight: '700' },
  muted: { color: appColors.secondaryText, fontSize: typography.caption },
  balance: { maxWidth: '42%', alignItems: 'flex-end', gap: spacing.xs },
  amount: { color: appColors.text, fontSize: typography.body, fontWeight: '800' },
  error: { color: appColors.danger, fontSize: typography.body },
  errorFooter: { gap: spacing.md },
  addButton: {
    height: componentSizes.touchTarget,
    width: componentSizes.touchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: appColors.heroAction,
  },
});
