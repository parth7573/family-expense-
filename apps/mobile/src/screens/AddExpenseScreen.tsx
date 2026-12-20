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
import { Button, Chip, Modal, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  HeaderHero,
  PrimaryButton,
  ReceiptPicker,
  ScreenContainer,
  SecondaryButton,
  TextButton,
} from '../components/ui';
import { createCategory } from '../services/api/categories';
import {
  createExpense,
  deleteExpenseReceipt,
  getExpense,
  updateExpense,
  uploadExpenseReceipt,
} from '../services/api/expenses';
import type { CreateCategoryInput, ExpenseCategory } from '../services/api/types';
import { useCategories } from '../hooks/useCategories';
import { useAuth } from '../store/AuthContext';
import {
  appColors,
  componentSizes,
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
  return <AddExpenseForm />;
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
  const [receiptUploadProgress, setReceiptUploadProgress] = useState<number | null>(null);
  const [moreDetailsVisible, setMoreDetailsVisible] = useState(false);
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
  const [successVisible, setSuccessVisible] = useState(false);
  const successScale = useRef(new Animated.Value(0.7)).current;
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const originalCategoryId = useRef('');

  const amountPaise = parseRupeesToPaise(amountInput);
  const isEditing = Boolean(expenseId);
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
  const visibleCategories = availableCategories.slice(0, 7);

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!expenseId) return;
    let active = true;
    setMoreDetailsVisible(true);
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
      setSnackbar(t('expenses.categoryAdded'));
    } catch (createError) {
      const message = friendlyError(createError, t);
      setError(message);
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
    setSnackbar(message);
  };

  const handleSave = async () => {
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
      setMoreDetailsVisible(false);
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
    <ScreenContainer hero scroll={false}>
      <HeaderHero
        title={t(isEditing ? 'expenses.editTitle' : 'expenses.addTitle')}
        onBack={onBack}
        backLabel={t('common.back')}
      >
        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          {loadingExpense ? (
            <View style={styles.loadingBlock}>
              <Text variant="bodyLarge">{t('common.loading')}</Text>
            </View>
          ) : (
            <>
              <AppCard style={styles.amountCard}>
                <Text variant="labelLarge" style={styles.fieldLabel}>
                  {t('expenses.amount')}
                </Text>
                <View style={styles.amountField}>
                  <Text style={styles.rupeeSymbol}>₹</Text>
                  <TextInput
                    accessibilityLabel={t('expenses.amount')}
                    value={formatRupeeInput(amountInput)}
                    onChangeText={(value) => setAmountInput(formatRupeeInput(value))}
                    placeholder="0"
                    placeholderTextColor={appColors.secondaryText}
                    keyboardType="decimal-pad"
                    underlineColor="transparent"
                    activeUnderlineColor="transparent"
                    selectionColor={appColors.primary}
                    style={styles.amountInput}
                    contentStyle={styles.amountInputContent}
                    autoFocus={false}
                  />
                </View>
                {!amountInput ? (
                  <Text style={styles.amountHelper}>{t('expenses.amountHint')}</Text>
                ) : null}
              </AppCard>

              <View style={styles.section}>
                <Text variant="titleLarge" style={styles.sectionTitle}>
                  {t('expenses.chooseCategory')}
                </Text>
                {categoriesLoading ? (
                  <Text variant="bodyMedium" style={styles.secondaryText}>
                    {t('common.loading')}
                  </Text>
                ) : (
                  <View style={styles.categoryGrid}>
                    {visibleCategories.map((category) => (
                      <CategoryTile
                        key={category.id}
                        category={category}
                        label={getExpenseCategoryLabel(category, t)}
                        selected={selectedCategoryId === category.id}
                        onPress={() => setSelectedCategoryId(category.id)}
                      />
                    ))}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('expenses.moreCategories')}
                      onPress={() => setMoreCategoriesVisible(true)}
                      style={styles.categoryTile}
                    >
                      <View style={[styles.categoryCircle, styles.moreCategoryCircle]}>
                        <MaterialCommunityIcons
                          name="dots-horizontal"
                          size={componentSizes.categoryGlyph}
                          color={appColors.primary}
                        />
                      </View>
                      <Text
                        style={styles.categoryLabel}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                        android_hyphenationFrequency="none"
                      >
                        {t('expenses.moreCategories')}
                      </Text>
                    </Pressable>
                  </View>
                )}
                {categoriesError ? <Text style={styles.errorText}>{categoriesError}</Text> : null}
                {categoriesError ? (
                  <SecondaryButton label={t('common.retry')} onPress={() => void refresh()} />
                ) : null}
              </View>

              <View style={styles.section}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setMoreDetailsVisible((visible) => !visible)}
                  style={styles.moreDetailsToggle}
                >
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    {t(moreDetailsVisible ? 'expenses.lessDetails' : 'expenses.moreDetails')}
                  </Text>
                  <MaterialCommunityIcons
                    name={moreDetailsVisible ? 'chevron-up' : 'chevron-down'}
                    size={24}
                    color={appColors.primary}
                  />
                </Pressable>
                {moreDetailsVisible ? (
                  <AppCard>
                    <AppTextInput
                      label={t('expenses.title')}
                      value={title}
                      onChangeText={setTitle}
                      maxLength={160}
                    />
                    <View style={styles.detailFieldsRow}>
                      <View style={styles.detailSection}>
                        <Text variant="labelLarge" style={styles.fieldLabel}>
                          {t('expenses.paidBy')}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setPaidByPickerVisible(true)}
                          style={styles.selectRow}
                        >
                          <Text style={styles.selectText}>
                            {selectedMember?.name ??
                              currentUser?.name ??
                              user?.name ??
                              t('family.member')}
                          </Text>
                          <MaterialCommunityIcons
                            name="chevron-down"
                            size={24}
                            color={appColors.secondaryText}
                          />
                        </Pressable>
                      </View>
                      <View style={styles.detailSection}>
                        <Text variant="labelLarge" style={styles.fieldLabel}>
                          {t('expenses.date')}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDatePickerVisible(true)}
                          style={styles.selectRow}
                        >
                          <Text style={styles.selectText}>
                            {formatExpenseDate(expenseDate.toISOString(), i18n.language)}
                          </Text>
                          <MaterialCommunityIcons
                            name="calendar-month-outline"
                            size={22}
                            color={appColors.primary}
                          />
                        </Pressable>
                      </View>
                    </View>
                    <View style={styles.detailSection}>
                      <Text variant="labelLarge" style={styles.fieldLabel}>
                        {t('expenses.paymentMethod')}
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.paymentChipRow}
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <Chip
                            key={method}
                            selected={paymentMethod === method}
                            onPress={() => setPaymentMethod(method)}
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
                    <AppTextInput
                      label={t('expenses.notes')}
                      value={notes}
                      onChangeText={setNotes}
                      multiline
                      numberOfLines={2}
                      style={styles.notesInput}
                      maxLength={1000}
                    />
                    <ReceiptPicker
                      uri={receiptFile?.uri ?? receiptUrl}
                      progress={receiptUploadProgress}
                      disabled={saving}
                      onPick={(picked) => {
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
                ) : null}
              </View>

              {successVisible ? (
                <Animated.View
                  style={[styles.successMark, { transform: [{ scale: successScale }] }]}
                >
                  <MaterialCommunityIcons name="check-circle" size={28} color={appColors.success} />
                </Animated.View>
              ) : null}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </>
          )}
        </ScrollView>
        {!loadingExpense ? (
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
                <View style={styles.categoryGrid}>
                  {availableCategories.map((category) => (
                    <CategoryTile
                      key={category.id}
                      category={category}
                      label={getExpenseCategoryLabel(category, t)}
                      selected={selectedCategoryId === category.id}
                      onPress={() => {
                        setSelectedCategoryId(category.id);
                        setMoreCategoriesVisible(false);
                      }}
                    />
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setMoreCategoriesVisible(false);
                      setCategoryDialogVisible(true);
                    }}
                    style={styles.categoryTile}
                  >
                    <View style={[styles.categoryCircle, styles.newCategoryCircle]}>
                      <MaterialCommunityIcons
                        name="plus"
                        size={componentSizes.categoryGlyph}
                        color={appColors.primary}
                      />
                    </View>
                    <Text
                      style={styles.categoryLabel}
                      numberOfLines={2}
                      ellipsizeMode="tail"
                      android_hyphenationFrequency="none"
                    >
                      {t('expenses.newCategory')}
                    </Text>
                  </Pressable>
                </View>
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
                    <MaterialCommunityIcons name={iconKey} size={24} color={appColors.primary} />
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
        </Portal>
        <Snackbar
          visible={Boolean(snackbar)}
          onDismiss={() => setSnackbar('')}
          duration={2200}
          style={styles.snackbar}
          action={{ label: t('common.continue'), onPress: () => setSnackbar('') }}
        >
          {snackbar}
        </Snackbar>
      </HeaderHero>
    </ScreenContainer>
  );
}

interface CategoryTileProps {
  category: ExpenseCategory;
  label: string;
  selected: boolean;
  onPress: () => void;
}

function CategoryTile({ category, label, selected, onPress }: CategoryTileProps) {
  const iconName = category.iconKey as keyof typeof MaterialCommunityIcons.glyphMap;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.categoryTile}
    >
      <View
        style={[
          styles.categoryCircle,
          { backgroundColor: appColors[category.colorKey] },
          selected && styles.selectedCategoryCircle,
        ]}
      >
        <MaterialCommunityIcons
          name={iconName}
          size={componentSizes.categoryGlyph}
          color={appColors.primary}
        />
        {selected ? (
          <View style={styles.selectedCheck}>
            <MaterialCommunityIcons name="check" size={spacing.md} color={appColors.surface} />
          </View>
        ) : null}
      </View>
      <Text
        style={styles.categoryLabel}
        numberOfLines={2}
        ellipsizeMode="tail"
        android_hyphenationFrequency="none"
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  formScroll: { flex: 1 },
  formContent: { gap: spacing.lg, paddingBottom: spacing.xxl },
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
  amountHelper: { color: appColors.secondaryText, fontSize: typography.caption },
  section: { gap: spacing.md },
  sectionTitle: {
    color: appColors.text,
    fontSize: typography.section,
    lineHeight: typography.section + spacing.sm,
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
    rowGap: spacing.md,
  },
  categoryTile: {
    width: '23%',
    minHeight: componentSizes.categoryTileHeight,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  categoryCircle: {
    width: componentSizes.categoryCircle,
    height: componentSizes.categoryCircle,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedCategoryCircle: { borderColor: appColors.primary },
  selectedCheck: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.xs,
    width: componentSizes.categoryCheck,
    height: componentSizes.categoryCheck,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: appColors.primary,
  },
  newCategoryCircle: {
    backgroundColor: appColors.surface,
    borderStyle: 'dashed',
    borderColor: appColors.outline,
  },
  moreCategoryCircle: { backgroundColor: appColors.surfaceVariant },
  categoryLabel: {
    maxWidth: '100%',
    minHeight: componentSizes.categoryLabelHeight,
    color: appColors.text,
    textAlign: 'center',
    fontSize: typography.categoryLabel,
    lineHeight: typography.categoryLabel + spacing.xs,
  },
  moreDetailsToggle: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailFieldsRow: { flexDirection: 'row', gap: spacing.sm },
  detailSection: { flex: 1, minWidth: 0, gap: spacing.sm },
  selectRow: {
    minHeight: componentSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: appColors.outline,
    borderRadius: radii.field,
    paddingHorizontal: spacing.sm,
    backgroundColor: appColors.surface,
  },
  selectText: { flex: 1, color: appColors.text, fontSize: typography.body },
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
  receiptPlaceholder: {
    minHeight: componentSizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.background,
  },
  secondaryText: { flex: 1, color: appColors.secondaryText, fontSize: typography.body },
  selectionSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  summaryCategory: { flex: 1, color: appColors.secondaryText, fontSize: typography.caption },
  summaryAmount: {
    color: appColors.text,
    fontSize: typography.body,
    fontWeight: '800',
  },
  successMark: { alignSelf: 'center' },
  errorText: { color: appColors.danger, fontSize: typography.body },
  saveFooter: {
    gap: spacing.sm,
    marginHorizontal: -spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: appColors.surfaceVariant,
    backgroundColor: appColors.surface,
    ...shadows.footer,
  },
  saveButton: { marginTop: 0 },
  snackbar: { bottom: componentSizes.buttonHeight + spacing.xxl + spacing.lg },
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
});

function getCurrencyLocale(language: string): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'gu') return 'gu-IN';
  return 'en-IN';
}
