import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconButton, Menu, Text } from 'react-native-paper';
import {
  AppCard,
  CompactHero,
  EmptyState,
  ListRow,
  PrimaryButton,
  SkeletonPlaceholder,
} from '../components/ui';
import type { MainTabParamList, ProfileStackParamList } from '../navigation/types';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/api/notifications';
import type { AppNotification, NotificationListResponse } from '../services/api/types';
import {
  appColors,
  componentSizes,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';
import { useNotificationCount } from '../store/NotificationCountContext';

type Props = NativeStackScreenProps<ProfileStackParamList, 'NotificationCenter'>;

export function NotificationCenterScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [pagination, setPagination] = useState<NotificationListResponse['pagination'] | null>(null);
  const { unreadCount, setUnreadCount } = useNotificationCount();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [menuId, setMenuId] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getNotifications(1);
      setNotifications(result.notifications);
      setPagination(result.pagination);
      setUnreadCount(result.unreadCount);
    } catch (loadError) {
      setError(friendlyError(loadError, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loadMore = async () => {
    if (!pagination?.hasNextPage || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const result = await getNotifications(pagination.page + 1);
      setNotifications((current) => [...current, ...result.notifications]);
      setPagination(result.pagination);
      setUnreadCount(result.unreadCount);
    } catch (loadError) {
      setError(friendlyError(loadError, t));
    } finally {
      setLoadingMore(false);
    }
  };

  const groups = useMemo(
    () => groupByDay(notifications, i18n.language, t),
    [i18n.language, notifications, t],
  );

  const markAllRead = async () => {
    if (!unreadCount) return;
    setError('');
    try {
      await markAllNotificationsRead();
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, isRead: true })),
      );
      setUnreadCount(0);
    } catch (actionError) {
      setError(friendlyError(actionError, t));
    }
  };

  const openNotification = async (item: AppNotification) => {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setNotifications((current) =>
          current.map((notification) =>
            notification.id === item.id ? { ...notification, isRead: true } : notification,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (actionError) {
        setError(friendlyError(actionError, t));
      }
    }
    navigateToEntity(item, navigation.getParent<BottomTabNavigationProp<MainTabParamList>>());
  };

  const confirmDelete = (item: AppNotification) => {
    setMenuId('');
    Alert.alert(t('notifications.deleteTitle'), t('notifications.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('expenses.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteNotification(item.id);
              setNotifications((current) => current.filter((value) => value.id !== item.id));
              if (!item.isRead) setUnreadCount((count) => Math.max(0, count - 1));
            } catch (actionError) {
              setError(friendlyError(actionError, t));
            }
          })();
        },
      },
    ]);
  };

  const header = (
    <>
      <CompactHero
        title={t('notifications.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.back')}
        rightAction={
          <IconButton
            icon="check-all"
            size={iconSizes.medium}
            accessibilityLabel={t('notifications.markAllRead')}
            onPress={() => void markAllRead()}
            disabled={!unreadCount}
            iconColor={unreadCount ? appColors.surface : appColors.heroSubtitle}
          />
        }
      />
      <View style={styles.body}>
          {error ? (
            <AppCard>
              <Text style={styles.error}>{error}</Text>
              <PrimaryButton label={t('common.retry')} onPress={() => void refresh()} />
            </AppCard>
          ) : null}
          {loading && notifications.length === 0 ? (
            <AppCard>
              <SkeletonPlaceholder lines={4} />
            </AppCard>
          ) : notifications.length === 0 && !error ? (
            <AppCard>
              <EmptyState title={t('notifications.emptyTitle')} />
            </AppCard>
          ) : (
            <>
              {groups.map((group) => (
                <AppCard key={group.key} title={group.label}>
                  {group.items.map((item) => (
                    <View
                      key={item.id}
                      style={[styles.notificationRow, !item.isRead && styles.unreadRow]}
                    >
                      <ListRow
                        title={t(item.titleKey, localizeParams(item.params, i18n.language))}
                        subtitle={`${t(item.bodyKey, localizeParams(item.params, i18n.language))}\n${relativeTime(item.createdAt, i18n.language, t)}`}
                        icon={iconForType(item.type)}
                        iconBackgroundColor={tintForType(item.type)}
                        minHeight={componentSizes.historyRowHeight}
                        right={
                          <View style={styles.rowActions}>
                            {!item.isRead ? <View style={styles.unreadDot} /> : null}
                            <Menu
                              visible={menuId === item.id}
                              onDismiss={() => setMenuId('')}
                              anchor={
                                <IconButton
                                  icon="dots-vertical"
                                  size={iconSizes.medium}
                                  accessibilityLabel={t('notifications.options')}
                                  onPress={() => setMenuId(item.id)}
                                />
                              }
                            >
                              <Menu.Item
                                leadingIcon="delete-outline"
                                title={t('expenses.delete')}
                                onPress={() => confirmDelete(item)}
                              />
                            </Menu>
                          </View>
                        }
                        onPress={() => void openNotification(item)}
                      />
                    </View>
                  ))}
                </AppCard>
              ))}
              {pagination?.hasNextPage ? (
                <PrimaryButton
                  label={loadingMore ? t('common.loading') : t('notifications.loadMore')}
                  onPress={() => void loadMore()}
                  loading={loadingMore}
                  disabled={loadingMore}
                />
              ) : null}
            </>
          )}
      </View>
    </>
  );

  return (
    <FlatList
      style={styles.scroll}
      data={[]}
      keyExtractor={() => 'notifications'}
      ListHeaderComponent={header}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading && notifications.length > 0} onRefresh={refresh} />
      }
    />
  );
}

function groupByDay(
  items: AppNotification[],
  language: string,
  translate: (key: string) => string,
): { key: string; label: string; items: AppNotification[] }[] {
  const groups = new Map<string, AppNotification[]>();
  for (const item of items) {
    const key = istDayKey(item.createdAt);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const today = istDayKey(new Date().toISOString());
  const yesterday = istDayKey(new Date(Date.now() - 86_400_000).toISOString());
  return [...groups.entries()].map(([key, groupItems]) => ({
    key,
    label:
      key === today
        ? translate('notifications.today')
        : key === yesterday
          ? translate('notifications.yesterday')
          : new Intl.DateTimeFormat(localeFor(language), {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              timeZone: 'Asia/Kolkata',
            }).format(new Date(groupItems[0].createdAt)),
    items: groupItems,
  }));
}

function istDayKey(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function localizeParams(
  params: AppNotification['params'],
  language: string,
): Record<string, string | number | boolean> {
  const output: Record<string, string | number | boolean> = { ...params };
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'number' && key.toLowerCase().endsWith('paise')) {
      output[key] = formatPaise(value, localeFor(language));
    } else if (typeof value === 'number' && key === 'month' && value >= 1 && value <= 12) {
      output[key] = new Intl.DateTimeFormat(localeFor(language), {
        month: 'long',
        timeZone: 'Asia/Kolkata',
      }).format(new Date(Date.UTC(2026, value - 1, 15)));
    } else if (typeof value === 'number') {
      output[key] = value.toLocaleString(localeFor(language));
    }
  }
  return output;
}

function relativeTime(value: string, language: string, translate: (key: string) => string): string {
  const milliseconds = Date.now() - new Date(value).getTime();
  const hours = Math.floor(milliseconds / 3_600_000);
  if (hours < 1) return translate('notifications.justNow');
  if (hours < 24) {
    if (typeof Intl.RelativeTimeFormat === 'function') {
      return new Intl.RelativeTimeFormat(localeFor(language), { numeric: 'auto' }).format(-hours, 'hour');
    }
    if (language === 'hi') return `${hours} घंटे पहले`;
    if (language === 'gu') return `${hours} કલાક પહેલાં`;
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  const days = Math.floor(hours / 24);
  if (typeof Intl.RelativeTimeFormat === 'function') {
    return new Intl.RelativeTimeFormat(localeFor(language), { numeric: 'auto' }).format(-days, 'day');
  }
  if (language === 'hi') return `${days} दिन पहले`;
  if (language === 'gu') return `${days} દિવસ પહેલાં`;
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function localeFor(language: string): string {
  return language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
}

function iconForType(type: AppNotification['type']): keyof typeof MaterialCommunityIcons.glyphMap {
  if (type.startsWith('expense')) return 'receipt-text-outline';
  if (type.startsWith('member')) return 'account-group-outline';
  if (type.startsWith('budget')) return 'wallet-outline';
  if (type.startsWith('document')) return 'file-document-outline';
  return 'chart-box-outline';
}

function tintForType(type: AppNotification['type']): string {
  if (type.startsWith('expense')) return appColors.mint;
  if (type.startsWith('member')) return appColors.lavender;
  if (type.startsWith('budget')) return appColors.butter;
  if (type.startsWith('document')) return appColors.sky;
  return appColors.peach;
}

function navigateToEntity(
  item: AppNotification,
  parent?: BottomTabNavigationProp<MainTabParamList>,
): void {
  if (item.entityType === 'expense' && item.entityId) {
    parent?.navigate('TransactionsStack', {
      screen: 'ExpenseDetail',
      params: { expenseId: item.entityId },
    });
  } else if (item.entityType === 'document' && item.entityId) {
    parent?.navigate('ProfileStack', {
      screen: 'DocumentDetail',
      params: { documentId: item.entityId },
    });
  } else if (item.entityType === 'budget') {
    parent?.navigate('ProfileStack', { screen: 'Budget' });
  } else if (item.entityType === 'report') {
    parent?.navigate('Reports');
  } else if (item.entityType === 'member' || item.entityType === 'family') {
    parent?.navigate('ProfileStack', { screen: 'ProfileHome' });
  }
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: appColors.background },
  content: { flexGrow: 1, paddingHorizontal: 0 },
  body: {
    gap: spacing.lg,
    marginTop: -spacing.xl,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  notificationRow: { borderRadius: radii.small },
  unreadRow: { backgroundColor: appColors.accentTint },
  rowActions: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  unreadDot: {
    width: spacing.sm,
    height: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: appColors.primary,
  },
  error: { color: appColors.danger, fontSize: typography.body },
});
