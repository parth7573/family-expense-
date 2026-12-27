import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  CATEGORY_COLOR_KEYS,
  CATEGORY_ICON_KEYS,
  PAYMENT_METHODS,
  type CategoryColorKey,
  type CategoryIconKey,
  type PaymentMethod,
} from '@family-expense-manager/shared';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Button, Chip, Modal, Portal, Text } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  IconCircle,
  ListRow,
  PrimaryButton,
  ReceiptPicker,
  ScrollScreen,
  SlimHero,
  SecondaryButton,
  TextButton,
  TopToast,
} from '../components/ui';
import { createCategory } from '../services/api/categories';
import { previewBudgetImpact } from '../services/api/budgets';
import {
  createExpense,
  deleteExpenseReceipt,
  getExpense,
  getExpenses,
  updateExpense,
  uploadExpenseReceipt,
} from '../services/api/expenses';
import type {
  BudgetPreview,
  BudgetPreviewSection,
  CreateCategoryInput,
  ExpenseCategory,
} from '../services/api/types';
import type { MainTabParamList } from '../navigation/types';
import { useCategories } from '../hooks/useCategories';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
  iconSizes,
  layout,
  radii,
  shadows,
  spacing,
  typography,
} from '../theme/theme';
import { formatPaise, formatRupeeInput, parseRupeesToPaise } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';
import { formatExpenseDate, getExpenseCategoryLabel } from '../utils/expensePresentation';
import type { PickedDocumentFile } from '../utils/documentFiles';

interface AddExpenseFormProps {
  expenseId?: string;
  onBack?: () => void;
  onSaved?: () => void;
}

export function AddExpenseScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  return <AddExpenseForm onBack={() => navigation.navigate('Home')} />;
}

export function AddExpenseForm({ expenseId, onBack, onSaved }: AddExpenseFormProps) {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const { user, family } = useAuth();
  const {
    categories,
    loading: categoriesLoading,
    error: categoriesError,
    refresh,
  } = useCategories();
  const [amountInput, setAmountInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [paidById, setPaidById] = useState(user?.id ?? '');
  const [expenseDate, setExpenseDate] = useState(new Date());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<PickedDocumentFile | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptRemoved, setReceiptRemoved] = useState(false);
  const [hasPersistedReceipt, setHasPersistedReceipt] = useState(false);
  const [createdExpenseId, setCreatedExpenseId] = useState('');
  const [recentCategoryIds, setRecentCategoryIds] = useState<string[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [receiptUploadProgress, setReceiptUploadProgress] = useState<number | null>(null);
  const [amountActive, setAmountActive] = useState(true);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [paidByPickerVisible, setPaidByPickerVisible] = useState(false);
  const [categoryDialogVisible, setCategoryDialogVisible] = useState(false);
  const [moreCategoriesVisible, setMoreCategoriesVisible] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState<CategoryIconKey>('tag-outline');
  const [newCategoryColor, setNewCategoryColor] = useState<CategoryColorKey>('lavender');
  const [saving, setSaving] = useState(false);
  const [loadingExpense, setLoadingExpense] = useState(Boolean(expenseId));
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [error, setError] = useState('');
  const [snackbar, setSnackbar] = useState('');
  const [snackbarTone, setSnackbarTone] = useState<'success' | 'error'>('success');
  const [successVisible, setSuccessVisible] = useState(false);
  const [budgetPreview, setBudgetPreview] = useState<Awaited<ReturnType<typeof previewBudgetImpact>> | null>(null);
  const [budgetPreviewVisible, setBudgetPreviewVisible] = useState(false);
  const successScale = useRef(new Animated.Value(0.7)).current;
  const keypadProgress = useRef(new Animated.Value(0)).current;
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const originalCategoryId = useRef('');

  const amountPaise = parseRupeesToPaise(amountInput);
  const isEditing = Boolean(expenseId);
  const previewExceeded =
    budgetPreview?.total?.status === 'exceeded' || budgetPreview?.member?.status === 'exceeded';
  const currentUser = family?.members.find((member) => member.userId === user?.id);
  const selectedMember = family?.members.find((member) => member.userId === paidById);
  const availableCategories = useMemo(() => {
    const active = categories.filter((category) => category.isActive);
    if (editingCategory && !active.some((category) => category.id === editingCategory.id)) {
      return [...active, editingCategory];
    }
    return active;
  }, [categories, editingCategory]);
  const selectedCategory = availableCategories.find(
    (category) => category.id === selectedCategoryId,
  );
  const frequentCategories = useMemo(() => {
    const recent = recentCategoryIds
      .map((categoryId) => availableCategories.find((category) => category.id === categoryId))
      .filter((category): category is ExpenseCategory => Boolean(category));
    const defaults = availableCategories.filter(
      (category) => !recent.some((recentCategory) => recentCategory.id === category.id),
    );
    return [...recent, ...defaults].slice(0, 5);
  }, [availableCategories, recentCategoryIds]);
  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLocaleLowerCase();
    if (!query) return availableCategories;
    return availableCategories.filter((category) =>
      getExpenseCategoryLabel(category, t).toLocaleLowerCase().includes(query),
    );
  }, [availableCategories, categorySearch, t]);
  const handleAmountKey = (key: string) => {
    if (key === 'backspace') {
      setAmountInput((current) => current.slice(0, -1));
      return;
    }
    setAmountInput((current) => {
      if (key === '.') {
        if (!current || current.includes('.') || current.length === 0) return current;
        return `${current}.`;
      }
      const [rupees = '', paise = ''] = current.split('.');
      if (current.includes('.')) {
        if (paise.length >= 2) return current;
        return `${rupees}.${paise}${key}`;
      }
      const nextRupees = rupees === '0' ? key : `${rupees}${key}`;
      if (nextRupees.length > 9) return current;
      return nextRupees;
    });
  };

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (amountActive) {
      keypadProgress.setValue(0);
      Animated.timing(keypadProgress, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [amountActive, keypadProgress]);

  useEffect(() => {
    let active = true;
    void getExpenses({ page: 1, limit: 20 })
      .then(({ expenses }) => {
        if (!active) return;
        setRecentCategoryIds([...new Set(expenses.map((expense) => expense.categoryId))]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, translateRef.current));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!expenseId) return;
    let active = true;
    setLoadingExpense(true);
    void getExpense(expenseId)
      .then((expense) => {
        if (!active) return;
        const rupees = Math.floor(expense.amountPaise / 100);
        const paise = (expense.amountPaise % 100).toString().padStart(2, '0');
        setAmountInput(`${rupees}.${paise}`);
        setSelectedCategoryId(expense.categoryId);
        originalCategoryId.current = expense.categoryId;
        setEditingCategory(expense.category);
        setTitle(expense.title);
        setPaidById(expense.paidBy.id);
        setExpenseDate(new Date(expense.expenseDate));
        setPaymentMethod(expense.paymentMethod);
        setNotes(expense.notes ?? '');
        setReceiptUrl(expense.receipt?.thumbnailUrl ?? expense.receipt?.url ?? null);
        setHasPersistedReceipt(Boolean(expense.receipt));
        setReceiptRemoved(false);
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, translateRef.current));
      })
      .finally(() => {
        if (active) setLoadingExpense(false);
      });

    return () => {
      active = false;
    };
  }, [expenseId]);

  const handleCreateCategory = async () => {
    const categoryName = newCategoryName.trim();
    if (!categoryName) {
      setError(t('errors.required'));
      return;
    }

    setSaving(true);
    setError('');
    try {
      const input: CreateCategoryInput = {
        name: categoryName,
        iconKey: newCategoryIcon,
        colorKey: newCategoryColor,
      };
      const category = await createCategory(input);
      await refresh();
      setSelectedCategoryId(category.id);
      setNewCategoryName('');
      setCategoryDialogVisible(false);
      setSnackbarTone('success');
      setSnackbar(t('expenses.categoryAdded'));
    } catch (createError) {
      const message = friendlyError(createError, t);
      setError(message);
      setSnackbarTone('error');
      setSnackbar(message);
    } finally {
      setSaving(false);
    }
  };

  const showSuccess = (message: string) => {
    if (successTimer.current) clearTimeout(successTimer.current);
    setSuccessVisible(true);
    successScale.setValue(0.7);
    Animated.spring(successScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 18,
    }).start();
    successTimer.current = setTimeout(() => setSuccessVisible(false), 1800);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      (hapticError: unknown) => console.warn('Expense save haptic failed:', hapticError),
    );
    setSnackbarTone('success');
    setSnackbar(message);
  };

  const handleSave = async () => {
    if (amountPaise === null || !selectedCategoryId) return;
    setSaving(true);
    try {
      const preview = await previewBudgetImpact({
        amountPaise,
        paidBy: paidById || user?.id,
        expenseDate: expenseDate.toISOString(),
        ...(expenseId ? { excludeExpenseId: expenseId } : {}),
      });
      if (hasBudgetAlert(preview)) {
        setBudgetPreview(preview);
        setBudgetPreviewVisible(true);
        return;
      }
    } catch {
      // Budget preview is advisory; an unavailable preview must not block saving.
    } finally {
      setSaving(false);
    }
    await saveExpense();
  };

  const saveExpense = async () => {
    if (amountPaise === null || !selectedCategoryId) return;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    try {
      const values = {
        title: title.trim(),
        amountPaise,
        categoryId: selectedCategoryId,
        paidBy: paidById || user?.id,
        paymentMethod,
        expenseDate: expenseDate.toISOString(),
        notes: notes.trim(),
      };
      let targetExpenseId = expenseId ?? createdExpenseId;
      if (!targetExpenseId) {
        const created = await createExpense(values);
        targetExpenseId = created.id;
        setCreatedExpenseId(created.id);
        originalCategoryId.current = selectedCategoryId;
      } else {
        const { categoryId, ...sameCategoryValues } = values;
        const updateValues =
          selectedCategoryId === originalCategoryId.current
            ? sameCategoryValues
            : { ...values, categoryId };
        await updateExpense(targetExpenseId, updateValues);
      }

      if (receiptFile) {
        setReceiptUploadProgress(0);
        const receipt = await uploadExpenseReceipt(
          targetExpenseId,
          { uri: receiptFile.uri, name: receiptFile.name, type: receiptFile.type },
          setReceiptUploadProgress,
        );
        setReceiptUrl(receipt.thumbnailUrl);
        setHasPersistedReceipt(true);
        setReceiptFile(null);
        setReceiptRemoved(false);
      } else if (receiptRemoved && hasPersistedReceipt) {
        await deleteExpenseReceipt(targetExpenseId);
        setReceiptUrl(null);
        setHasPersistedReceipt(false);
        setReceiptRemoved(false);
      }
      setCreatedExpenseId('');
      setAmountInput('');
      setSelectedCategoryId('');
      setTitle('');
      setPaidById(user?.id ?? '');
      setExpenseDate(new Date());
      setPaymentMethod('cash');
      setNotes('');
      setReceiptFile(null);
      setReceiptUrl(null);
      setReceiptRemoved(false);
      setHasPersistedReceipt(false);
      setAmountActive(false);
      showSuccess(t(expenseId ? 'expenses.expenseUpdated' : 'expenses.expenseAdded'));
      onSaved?.();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setReceiptUploadProgress(null);
      setSaving(false);
    }
  };

  const handleDateChange = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'set' && value) setExpenseDate(value);
    if (Platform.OS === 'android' || event.type === 'dismissed') setDatePickerVisible(false);
  };

  return (
    <View style={styles.screen}>
      <ScrollScreen
        hero={
          <SlimHero
            title={t(isEditing ? 'expenses.editTitle' : 'expenses.addTitle')}
            onBack={onBack ?? (() => {})}
            close
            backAccessibilityLabel={t('common.back')}
          />
        }
        bodyStyle={styles.formBody}
        keyboardDismissMode="interactive"
        footer={
          <>
            {!loadingExpense && amountActive ? (
              <Animated.View
                style={[
                  styles.keypadAnimation,
                  {
                    opacity: keypadProgress,
                    transform: [
                      {
                        translateY: keypadProgress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [spacing.xl, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <AppCard style={styles.keypadFooter}>
                  {[
                    ['1', '2', '3'],
                    ['4', '5', '6'],
                    ['7', '8', '9'],
                    ['.', '0', 'backspace'],
                  ].map((row) => (
                    <View key={row.join('-')} style={styles.keypadRow}>
                      {row.map((key) => (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityLabel={key === 'backspace' ? t('common.back') : key}
                          onPress={() => handleAmountKey(key)}
                          style={styles.keypadKey}
                        >
                          {key === 'backspace' ? (
                            <MaterialCommunityIcons
                              name="backspace-outline"
                              size={iconSizes.medium}
                              color={appColors.text}
                            />
                          ) : (
                            <Text style={styles.keypadKeyText}>{key}</Text>
                          )}
                        </Pressable>
                      ))}
                    </View>
                  ))}
                  <PrimaryButton label={t('common.done')} onPress={() => setAmountActive(false)} />
                </AppCard>
              </Animated.View>
            ) : null}
            {!loadingExpense && !amountActive ? (
              <View style={styles.saveFooter}>
                <View style={styles.selectionSummary}>
                  <Text style={styles.summaryCategory} numberOfLines={1}>
                    {selectedCategory
                      ? getExpenseCategoryLabel(selectedCategory, t)
                      : t('expenses.chooseCategory')}
                  </Text>
                  <Text style={styles.summaryAmount}>
                    {amountPaise === null
                      ? t('expenses.amountNotEntered')
                      : formatPaise(amountPaise, getCurrencyLocale(i18n.language))}
                  </Text>
                </View>
                <PrimaryButton
                  label={t('expenses.saveExpense')}
                  onPress={() => void handleSave()}
                  loading={saving}
                  disabled={saving || amountPaise === null || !selectedCategoryId || categoriesLoading}
                  style={styles.saveButton}
                />
              </View>
            ) : null}
          </>
        }
      >
          {loadingExpense ? (
            <View style={styles.loadingBlock}>
              <Text variant="bodyLarge">{t('common.loading')}</Text>
            </View>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  Keyboard.dismiss();
                  setAmountActive(true);
                }}
              >
              <AppCard style={styles.amountCard}>
                <Text variant="labelLarge" style={styles.fieldLabel}>
                  {t('expenses.amount')}
                </Text>
                <View style={styles.amountField}>
                  <Text style={styles.rupeeSymbol}>₹</Text>
                  <Text
                    accessibilityRole="text"
                    style={[styles.amountDisplay, !amountInput && styles.amountPlaceholder]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {amountInput ? formatRupeeInput(amountInput) : '0'}
                  </Text>
                </View>
                {!amountInput ? (
                  <Text style={styles.amountHelper}>{t('expenses.amountHint')}</Text>
                ) : null}
              </AppCard>
              </Pressable>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.frequentCategories}
                  >
                    {frequentCategories.map((category) => (
                      <Chip
                        key={category.id}
                        selected={selectedCategoryId === category.id}
                        onPress={() => {
                          Keyboard.dismiss();
                          setAmountActive(false);
                          setSelectedCategoryId(category.id);
                        }}
                        style={styles.frequentCategoryChip}
                        textStyle={styles.chipText}
                      >
                        {getExpenseCategoryLabel(category, t)}
                      </Chip>
                    ))}
                  </ScrollView>

                  <AppCard style={styles.fieldsCard}>
                    <ListRow
                      title={t('expenses.categoryFilter')}
                      subtitle={
                        selectedCategory
                          ? getExpenseCategoryLabel(selectedCategory, t)
                          : t('expenses.chooseCategory')
                      }
                      leading={
                        <IconCircle
                          icon={selectedCategory?.iconKey ?? 'tag-outline'}
                          backgroundColor={
                            selectedCategory
                              ? appColors[selectedCategory.colorKey]
                              : appColors.surfaceVariant
                          }
                        />
                      }
                      right={<MaterialCommunityIcons name="chevron-right" size={iconSizes.medium} color={appColors.secondaryText} />}
                      onPress={() => {
                        Keyboard.dismiss();
                        setAmountActive(false);
                        setMoreCategoriesVisible(true);
                      }}
                    />
                    <View style={styles.fieldDivider} />
                    <AppTextInput
                      label={t('expenses.title')}
                      value={title}
                      onChangeText={setTitle}
                      onFocus={() => setAmountActive(false)}
                      maxLength={160}
                      style={styles.fieldInput}
                    />
                    <View style={styles.fieldDivider} />
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        Keyboard.dismiss();
                        setAmountActive(false);
                        setPaidByPickerVisible(true);
                      }}
                      style={styles.fieldRow}
                    >
                      <Text style={styles.fieldLabel}>{t('expenses.paidBy')}</Text>
                      <Text style={styles.fieldValue} numberOfLines={1}>
                        {selectedMember?.name ?? currentUser?.name ?? user?.name ?? t('family.member')}
                      </Text>
                      <MaterialCommunityIcons name="chevron-down" size={iconSizes.medium} color={appColors.secondaryText} />
                    </Pressable>
                    <View style={styles.fieldDivider} />
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        Keyboard.dismiss();
                        setAmountActive(false);
                        setDatePickerVisible(true);
                      }}
                      style={styles.fieldRow}
                    >
                      <Text style={styles.fieldLabel}>{t('expenses.date')}</Text>
                      <Text style={styles.fieldValue} numberOfLines={1}>
                        {formatExpenseDate(expenseDate.toISOString(), i18n.language)}
                      </Text>
                      <MaterialCommunityIcons name="calendar-month-outline" size={iconSizes.medium} color={appColors.primary} />
                    </Pressable>
                    <View style={styles.fieldDivider} />
                    <View style={styles.paymentField}>
                      <Text style={styles.fieldLabel}>{t('expenses.paymentMethod')}</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.paymentChipRow}
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <Chip
                            key={method}
                            selected={paymentMethod === method}
                            onPress={() => {
                              Keyboard.dismiss();
                              setAmountActive(false);
                              setPaymentMethod(method);
                            }}
                            style={[
                              styles.paymentChip,
                              paymentMethod === method && styles.selectedPaymentChip,
                            ]}
                            textStyle={styles.chipText}
                            showSelectedCheck={false}
                          >
                            {t(`payment.${method}`)}
                          </Chip>
                        ))}
                      </ScrollView>
                    </View>
                    <View style={styles.fieldDivider} />
                    <AppTextInput
                      label={t('expenses.notes')}
                      value={notes}
                      onChangeText={setNotes}
                      onFocus={() => setAmountActive(false)}
                      multiline
                      numberOfLines={2}
                      style={styles.notesInput}
                      maxLength={1000}
                    />
                    <View style={styles.fieldDivider} />
                    <ReceiptPicker
                      uri={receiptFile?.uri ?? receiptUrl}
                      progress={receiptUploadProgress}
                      disabled={saving}
                      onPick={(picked) => {
                        Keyboard.dismiss();
                        setAmountActive(false);
                        setReceiptFile(picked);
                        setReceiptUrl(picked.uri);
                        setReceiptRemoved(false);
                      }}
                      onRemove={() => {
                        setReceiptFile(null);
                        setReceiptUrl(null);
                        setReceiptRemoved(true);
                      }}
                      onError={setError}
                    />
                  </AppCard>
                  {categoriesError ? <Text style={styles.errorText}>{categoriesError}</Text> : null}
                  {categoriesError ? (
                    <SecondaryButton label={t('common.retry')} onPress={() => void refresh()} />
                  ) : null}

              {successVisible ? (
                <Animated.View
                  style={[styles.successMark, { transform: [{ scale: successScale }] }]}
                >
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={iconSizes.large}
                    color={appColors.success}
                  />
                </Animated.View>
              ) : null}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </>
          )}
      </ScrollScreen>

        <Portal>
          <Modal
            visible={moreCategoriesVisible}
            onDismiss={() => setMoreCategoriesVisible(false)}
            contentContainerStyle={[styles.sheet, styles.categorySheet]}
          >
            <View style={styles.modalContent}>
              <Text variant="titleLarge" style={styles.sectionTitle}>
                {t('expenses.chooseCategory')}
              </Text>
              <ScrollView
                style={styles.categoryModalScroll}
                contentContainerStyle={styles.categoryModalContent}
                keyboardShouldPersistTaps="handled"
              >
                <AppTextInput
                  value={categorySearch}
                  onChangeText={setCategorySearch}
                  placeholder={t('expenses.categorySearch')}
                  accessibilityLabel={t('expenses.categorySearch')}
                  left={<MaterialCommunityIcons name="magnify" size={iconSizes.medium} color={appColors.secondaryText} />}
                  onFocus={() => setAmountActive(false)}
                />
                {filteredCategories.map((category) => (
                  <ListRow
                    key={category.id}
                    title={getExpenseCategoryLabel(category, t)}
                    leading={
                      <IconCircle
                        icon={category.iconKey}
                        backgroundColor={appColors[category.colorKey]}
                      />
                    }
                    right={
                      selectedCategoryId === category.id ? (
                        <MaterialCommunityIcons name="check-circle" size={iconSizes.medium} color={appColors.primary} />
                      ) : undefined
                    }
                    onPress={() => {
                      setSelectedCategoryId(category.id);
                      setCategorySearch('');
                      setMoreCategoriesVisible(false);
                    }}
                  />
                ))}
                <ListRow
                  title={`+ ${t('expenses.newCategory')}`}
                  icon="plus-circle-outline"
                  onPress={() => {
                    setCategorySearch('');
                    setMoreCategoriesVisible(false);
                    setCategoryDialogVisible(true);
                  }}
                />
              </ScrollView>
            </View>
          </Modal>
          <Modal
            visible={categoryDialogVisible}
            onDismiss={() => setCategoryDialogVisible(false)}
            contentContainerStyle={styles.sheet}
          >
            <View style={styles.modalContent}>
              <Text variant="titleLarge" style={styles.sectionTitle}>
                {t('expenses.newCategory')}
              </Text>
              <AppTextInput
                label={t('expenses.categoryName')}
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                maxLength={80}
              />
              <Text variant="labelLarge" style={styles.fieldLabel}>
                {t('expenses.chooseIcon')}
              </Text>
              <View style={styles.iconOptions}>
                {CATEGORY_ICON_KEYS.slice(14).map((iconKey) => (
                  <Pressable
                    key={iconKey}
                    accessibilityRole="button"
                    accessibilityLabel={t('expenses.chooseIcon')}
                    onPress={() => setNewCategoryIcon(iconKey)}
                    style={[
                      styles.iconOption,
                      newCategoryIcon === iconKey && styles.selectedIconOption,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={iconKey}
                      size={iconSizes.medium}
                      color={appColors.primary}
                    />
                  </Pressable>
                ))}
              </View>
              <Text variant="labelLarge" style={styles.fieldLabel}>
                {t('expenses.chooseColor')}
              </Text>
              <View style={styles.colorOptions}>
                {CATEGORY_COLOR_KEYS.map((colorKey) => (
                  <Pressable
                    key={colorKey}
                    accessibilityRole="button"
                    accessibilityLabel={t('expenses.chooseColor')}
                    onPress={() => setNewCategoryColor(colorKey)}
                    style={styles.colorOption}
                  >
                    <View
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: appColors[colorKey] },
                        newCategoryColor === colorKey && styles.selectedColorOption,
                      ]}
                    />
                  </Pressable>
                ))}
              </View>
              <View style={styles.modalActions}>
                <TextButton
                  label={t('common.cancel')}
                  onPress={() => setCategoryDialogVisible(false)}
                  disabled={saving}
                  style={styles.modalAction}
                />
                <PrimaryButton
                  label={t('expenses.createCategory')}
                  onPress={() => void handleCreateCategory()}
                  loading={saving}
                  disabled={saving || !newCategoryName.trim()}
                  style={styles.modalAction}
                />
              </View>
            </View>
          </Modal>
          <Modal
            visible={paidByPickerVisible}
            onDismiss={() => setPaidByPickerVisible(false)}
            contentContainerStyle={styles.sheet}
          >
            <View style={styles.modalContent}>
              <Text variant="titleLarge" style={styles.sectionTitle}>
                {t('expenses.paidBy')}
              </Text>
              {family?.members.map((member) => (
                <Button
                  key={member.userId}
                  mode={paidById === member.userId ? 'contained' : 'text'}
                  onPress={() => {
                    setPaidById(member.userId);
                    setPaidByPickerVisible(false);
                  }}
                  style={styles.memberOption}
                >
                  {member.userId === user?.id
                    ? `${member.name} (${t('expenses.me')})`
                    : member.name}
                </Button>
              ))}
            </View>
          </Modal>
          {datePickerVisible && Platform.OS === 'ios' ? (
            <Modal
              visible
              onDismiss={() => setDatePickerVisible(false)}
              contentContainerStyle={styles.sheet}
            >
              <View style={styles.datePickerContent}>
                <DateTimePicker
                  value={expenseDate}
                  mode="date"
                  display="spinner"
                  onChange={handleDateChange}
                />
                <PrimaryButton
                  label={t('common.continue')}
                  onPress={() => setDatePickerVisible(false)}
                />
              </View>
            </Modal>
          ) : datePickerVisible ? (
            <DateTimePicker value={expenseDate} mode="date" onChange={handleDateChange} />
          ) : null}
          <Modal
            visible={budgetPreviewVisible && Boolean(budgetPreview)}
            onDismiss={() => setBudgetPreviewVisible(false)}
            contentContainerStyle={[
              styles.budgetAlertSheet,
              previewExceeded ? styles.budgetAlertDanger : styles.budgetAlertWarning,
            ]}
          >
            <View style={styles.budgetAlertContent}>
              <View style={styles.budgetAlertHeading}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={iconSizes.large}
                  color={previewExceeded ? appColors.danger : appColors.warning}
                />
                <Text style={styles.budgetAlertTitle}>{t('budgetAlert.title')}</Text>
              </View>
              {budgetPreview?.total && budgetPreview.total.status !== 'ok' ? (
                <View style={styles.budgetAlertBlock}>
                  <Text style={styles.budgetAlertLabel}>{t('budgetAlert.total')}</Text>
                  <Text style={styles.budgetAlertMessage}>
                    {previewSectionMessage(budgetPreview.total, t, i18n.language)}
                  </Text>
                </View>
              ) : null}
              {budgetPreview?.member && budgetPreview.member.status !== 'ok' ? (
                <View style={styles.budgetAlertBlock}>
                  <Text style={styles.budgetAlertLabel}>
                    {t('budgetAlert.member', { name: selectedMember?.name ?? user?.name ?? '' })}
                  </Text>
                  <Text style={styles.budgetAlertMessage}>
                    {previewSectionMessage(budgetPreview.member, t, i18n.language)}
                  </Text>
                </View>
              ) : null}
              <PrimaryButton
                label={t('budgetAlert.addAnyway')}
                onPress={() => {
                  setBudgetPreviewVisible(false);
                  void saveExpense();
                }}
              />
              <SecondaryButton
                label={t('budgetAlert.edit')}
                onPress={() => setBudgetPreviewVisible(false)}
              />
            </View>
          </Modal>
        </Portal>
        <TopToast
          visible={Boolean(snackbar)}
          message={snackbar}
          tone={snackbarTone}
          onDismiss={() => setSnackbar('')}
          duration={2500}
        />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  formArea: { flex: 1 },
  formScroll: { flex: 1 },
  formContent: { flexGrow: 1, paddingBottom: spacing.xxl },
  formBody: { gap: spacing.md, paddingTop: spacing.sm },
  amountCard: { alignItems: 'center', paddingVertical: spacing.lg },
  fieldLabel: { color: appColors.text, fontSize: typography.label, fontWeight: '600' },
  amountField: {
    width: '100%',
    minHeight: componentSizes.amountInputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  rupeeSymbol: { color: appColors.primary, fontSize: typography.amount, fontWeight: '700' },
  amountInput: {
    maxWidth: '82%',
    minWidth: 140,
    backgroundColor: appColors.surface,
    fontSize: typography.amount,
    fontWeight: '800',
    textAlign: 'center',
  },
  amountInputContent: { color: appColors.text, paddingHorizontal: spacing.xs },
  amountDisplay: {
    flex: 1,
    color: appColors.text,
    fontSize: typography.amount,
    lineHeight: typography.amount + spacing.sm,
    fontWeight: '800',
  },
  amountPlaceholder: { color: appColors.secondaryText },
  keypadFooter: {
    gap: spacing.sm,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: appColors.border,
  },
  keypadAnimation: { zIndex: 1 },
  keypadRow: { flexDirection: 'row', gap: spacing.sm },
  keypadKey: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
    backgroundColor: appColors.surfaceVariant,
  },
  keypadKeyText: { color: appColors.text, fontSize: typography.title, fontWeight: '700' },
  amountHelper: { color: appColors.secondaryText, fontSize: typography.caption },
  sectionTitle: {
    color: appColors.text,
    fontSize: typography.section,
    lineHeight: typography.section + spacing.sm,
    fontWeight: '700',
  },
  frequentCategories: {
    flexDirection: 'row',
    columnGap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  frequentCategoryChip: { backgroundColor: appColors.surface },
  fieldsCard: { paddingVertical: spacing.sm },
  fieldRow: {
    minHeight: componentSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fieldValue: {
    flex: 1,
    minWidth: 0,
    color: appColors.text,
    fontSize: typography.body,
    textAlign: 'right',
  },
  fieldInput: { height: componentSizes.buttonHeight - spacing.xs },
  fieldDivider: { height: componentSizes.divider, backgroundColor: appColors.border },
  paymentField: {
    minHeight: componentSizes.buttonHeight,
    justifyContent: 'center',
    gap: spacing.xs,
  },
  paymentChipRow: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm },
  paymentChip: {
    height: componentSizes.touchTarget,
    minHeight: componentSizes.touchTarget,
    justifyContent: 'center',
    backgroundColor: appColors.background,
  },
  selectedPaymentChip: { backgroundColor: appColors.accentTint },
  chipText: { color: appColors.text, fontSize: typography.body },
  notesInput: {
    height: componentSizes.buttonHeight + spacing.md,
    minHeight: componentSizes.buttonHeight + spacing.md,
    textAlignVertical: 'top',
  },
  selectionSummary: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  saveFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: appColors.border,
    backgroundColor: appColors.surface,
    ...shadows.footer,
  },
  summaryCategory: { color: appColors.secondaryText, fontSize: typography.caption },
  summaryAmount: {
    color: appColors.text,
    fontSize: typography.body,
    fontWeight: '800',
  },
  successMark: { alignSelf: 'center' },
  errorText: { color: appColors.danger, fontSize: typography.body },
  saveButton: { width: 144, marginTop: 0 },

  loadingBlock: { flex: 1, minHeight: componentSizes.buttonHeight * 3, justifyContent: 'center' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: spacing.xl,
    maxHeight: layout.bottomSheetMaxHeight,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    ...shadows.card,
  },
  categorySheet: { maxHeight: layout.bottomSheetMaxHeight },
  categoryModalScroll: { flexShrink: 1 },
  categoryModalContent: { gap: spacing.md, paddingBottom: spacing.md },
  modalContent: { gap: spacing.md },
  iconOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  iconOption: {
    minWidth: componentSizes.touchTarget,
    minHeight: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
    backgroundColor: appColors.background,
  },
  selectedIconOption: { borderWidth: 2, borderColor: appColors.primary },
  colorOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  colorOption: {
    width: componentSizes.touchTarget,
    height: componentSizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatch: {
    width: componentSizes.colorSwatch,
    height: componentSizes.colorSwatch,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedColorOption: { borderColor: appColors.primary },
  modalActions: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm },
  modalAction: { flex: 1 },
  memberOption: { minHeight: componentSizes.buttonHeight, justifyContent: 'center' },
  datePickerContent: { gap: spacing.md },
  budgetAlertSheet: {
    marginHorizontal: spacing.screen,
    padding: spacing.xl,
    backgroundColor: appColors.surface,
    borderRadius: radii.card,
    ...shadows.card,
  },
  budgetAlertDanger: { borderWidth: 2, borderColor: appColors.danger },
  budgetAlertWarning: { borderWidth: 2, borderColor: appColors.warning },
  budgetAlertContent: { gap: spacing.md },
  budgetAlertHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  budgetAlertTitle: { flex: 1, color: appColors.text, fontSize: typography.title, fontWeight: '700' },
  budgetAlertBlock: { gap: spacing.xs },
  budgetAlertLabel: { color: appColors.text, fontWeight: '700', fontSize: typography.body },
  budgetAlertMessage: { color: appColors.secondaryText, fontSize: typography.body, lineHeight: 22 },
});

function getCurrencyLocale(language: string): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'gu') return 'gu-IN';
  return 'en-IN';
}

function hasBudgetAlert(preview: BudgetPreview): boolean {
  return preview.total?.status === 'warning' ||
    preview.total?.status === 'exceeded' ||
    preview.member?.status === 'warning' ||
    preview.member?.status === 'exceeded';
}

function previewSectionMessage(
  section: BudgetPreviewSection,
  translate: TFunction,
  language: string,
): string {
  const limit = section.budgetPaise ?? section.limitPaise ?? 0;
  const before = Math.max(0, limit - section.spentPaise);
  if (section.status === 'exceeded' || section.remainingAfterPaise < 0) {
    return translate('budgetAlert.over', {
      amount: formatPaise(Math.max(0, -section.remainingAfterPaise), getCurrencyLocale(language)),
    });
  }
  return translate('budgetAlert.warning', {
    leftNow: formatPaise(before, getCurrencyLocale(language)),
    leftAfter: formatPaise(Math.max(0, section.remainingAfterPaise), getCurrencyLocale(language)),
  });
}
