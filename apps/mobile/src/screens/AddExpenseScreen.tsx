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
import { Animated, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Chip, Modal, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import {
  AppCard,
  AppTextInput,
  HeaderHero,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  TextButton,
} from '../components/ui';
import { createCategory } from '../services/api/categories';
import { createExpense, getExpense, updateExpense } from '../services/api/expenses';
import type { CreateCategoryInput, ExpenseCategory } from '../services/api/types';
import { useCategories } from '../hooks/useCategories';
import { useAuth } from '../store/AuthContext';
import { appColors, componentSizes, radii, shadows, spacing, typography } from '../theme/theme';
import { formatPaise, formatRupeeInput, parseRupeesToPaise } from '../utils/currency';
import { friendlyError } from '../utils/friendlyError';
import { formatExpenseDate, getExpenseCategoryLabel } from '../utils/expensePresentation';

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
  const [moreDetailsVisible, setMoreDetailsVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [paidByPickerVisible, setPaidByPickerVisible] = useState(false);
  const [categoryDialogVisible, setCategoryDialogVisible] = useState(false);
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
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, t));
      })
      .finally(() => {
        if (active) setLoadingExpense(false);
      });

    return () => {
      active = false;
    };
  }, [expenseId, t]);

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
      if (expenseId) {
        const { categoryId, ...sameCategoryValues } = values;
        const updateValues =
          selectedCategoryId === originalCategoryId.current
            ? sameCategoryValues
            : { ...values, categoryId };
        await updateExpense(expenseId, updateValues);
        showSuccess(t('expenses.expenseUpdated'));
      } else {
        await createExpense(values);
        setAmountInput('');
        setSelectedCategoryId('');
        setTitle('');
        setPaidById(user?.id ?? '');
        setExpenseDate(new Date());
        setPaymentMethod('cash');
        setNotes('');
        setMoreDetailsVisible(false);
        showSuccess(t('expenses.expenseAdded'));
      }
      onSaved?.();
    } catch (saveError) {
      setError(friendlyError(saveError, t));
    } finally {
      setSaving(false);
    }
  };

  const handleDateChange = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'set' && value) setExpenseDate(value);
    if (Platform.OS === 'android' || event.type === 'dismissed') setDatePickerVisible(false);
  };

  return (
    <ScreenContainer hero>
      <HeaderHero
        title={t(isEditing ? 'expenses.editTitle' : 'expenses.addTitle')}
        onBack={onBack}
        backLabel={t('common.back')}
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
                  accessibilityLabel={t('expenses.amountHint')}
                  value={formatRupeeInput(amountInput)}
                  onChangeText={(value) => setAmountInput(formatRupeeInput(value))}
                  keyboardType="decimal-pad"
                  placeholder={t('expenses.amountPlaceholder')}
                  placeholderTextColor={appColors.secondaryText}
                  underlineColor="transparent"
                  activeUnderlineColor="transparent"
                  selectionColor={appColors.primary}
                  style={styles.amountInput}
                  contentStyle={styles.amountInputContent}
                  autoFocus={false}
                />
              </View>
              {amountPaise !== null ? (
                <Text style={styles.amountPreview}>{formatPaise(amountPaise)}</Text>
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
                  {availableCategories.map((category) => (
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
                    accessibilityLabel={t('expenses.newCategory')}
                    onPress={() => setCategoryDialogVisible(true)}
                    style={styles.categoryTile}
                  >
                    <View style={[styles.categoryCircle, styles.newCategoryCircle]}>
                      <MaterialCommunityIcons
                        name="plus"
                        size={componentSizes.categoryGlyph}
                        color={appColors.primary}
                      />
                    </View>
                    <Text style={styles.categoryLabel} numberOfLines={2}>
                      {t('expenses.newCategory')}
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
                  <View style={styles.detailSection}>
                    <Text variant="labelLarge" style={styles.fieldLabel}>
                      {t('expenses.paymentMethod')}
                    </Text>
                    <View style={styles.chipWrap}>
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
                    </View>
                  </View>
                  <AppTextInput
                    label={t('expenses.notes')}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                    style={styles.notesInput}
                    maxLength={1000}
                  />
                  <View style={styles.receiptPlaceholder}>
                    <MaterialCommunityIcons
                      name="camera-outline"
                      size={22}
                      color={appColors.secondaryText}
                    />
                    <Text style={styles.secondaryText}>{t('expenses.receiptComingSoon')}</Text>
                  </View>
                </AppCard>
              ) : null}
            </View>

            {selectedCategory ? (
              <View style={styles.selectionSummary}>
                <Text style={styles.secondaryText}>
                  {getExpenseCategoryLabel(selectedCategory, t)}
                </Text>
                {amountPaise ? (
                  <Text style={styles.summaryAmount}>{formatPaise(amountPaise)}</Text>
                ) : null}
              </View>
            ) : null}
            {successVisible ? (
              <Animated.View style={[styles.successMark, { transform: [{ scale: successScale }] }]}>
                <MaterialCommunityIcons name="check-circle" size={28} color={appColors.success} />
              </Animated.View>
            ) : null}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <PrimaryButton
              label={t('expenses.saveExpense')}
              onPress={() => void handleSave()}
              loading={saving}
              disabled={saving || amountPaise === null || !selectedCategoryId || categoriesLoading}
              style={styles.saveButton}
            />
          </>
        )}

        <Portal>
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
      </View>
      <Text style={styles.categoryLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  amountCard: { alignItems: 'center', paddingVertical: spacing.xl },
  fieldLabel: { color: appColors.text, fontSize: typography.label, fontWeight: '600' },
  amountField: {
    width: '100%',
    minHeight: componentSizes.amountInputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  rupeeSymbol: { color: appColors.primary, fontSize: typography.hero, fontWeight: '700' },
  amountInput: {
    maxWidth: '82%',
    minWidth: 140,
    backgroundColor: appColors.surface,
    fontSize: typography.hero + spacing.xs,
    fontWeight: '800',
    textAlign: 'center',
  },
  amountInputContent: { color: appColors.text, paddingHorizontal: spacing.xs },
  amountPreview: { color: appColors.secondaryText, fontSize: typography.body },
  section: { gap: spacing.md },
  sectionTitle: { color: appColors.text, fontWeight: '700' },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    columnGap: spacing.sm,
    rowGap: spacing.lg,
  },
  categoryTile: {
    width: '31%',
    minHeight: componentSizes.categoryTileHeight,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  categoryCircle: {
    width: componentSizes.categoryCircle,
    height: componentSizes.categoryCircle,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedCategoryCircle: { borderColor: appColors.primary },
  newCategoryCircle: {
    backgroundColor: appColors.surface,
    borderStyle: 'dashed',
    borderColor: appColors.outline,
  },
  categoryLabel: {
    maxWidth: '100%',
    minHeight: componentSizes.categoryLabelHeight,
    color: appColors.text,
    textAlign: 'center',
    fontSize: typography.body,
    lineHeight: typography.body + spacing.sm,
  },
  moreDetailsToggle: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailSection: { gap: spacing.sm },
  selectRow: {
    minHeight: componentSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: appColors.outline,
    borderRadius: radii.field,
    paddingHorizontal: spacing.lg,
    backgroundColor: appColors.surface,
  },
  selectText: { color: appColors.text, fontSize: typography.body },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  paymentChip: {
    minHeight: componentSizes.touchTarget,
    justifyContent: 'center',
    backgroundColor: appColors.background,
  },
  selectedPaymentChip: { backgroundColor: appColors.accentTint },
  chipText: { color: appColors.text, fontSize: typography.body },
  notesInput: { minHeight: 96, textAlignVertical: 'top' },
  receiptPlaceholder: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.small,
    backgroundColor: appColors.background,
  },
  secondaryText: { flex: 1, color: appColors.secondaryText, fontSize: typography.body },
  selectionSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryAmount: { color: appColors.text, fontSize: typography.title, fontWeight: '800' },
  successMark: { alignSelf: 'center' },
  errorText: { color: appColors.danger, fontSize: typography.body },
  saveButton: { marginTop: 'auto' },
  loadingBlock: { flex: 1, minHeight: componentSizes.buttonHeight * 3, justifyContent: 'center' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: spacing.xl,
    backgroundColor: appColors.surface,
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    ...shadows.card,
  },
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
