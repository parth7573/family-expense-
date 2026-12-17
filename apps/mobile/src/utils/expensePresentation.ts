import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORY_DETAILS,
  type PaymentMethod,
} from '@family-expense-manager/shared';
import type { ExpenseCategory } from '../services/api/types';

export function getExpenseCategoryLabel(
  category: Pick<ExpenseCategory, 'name' | 'isSystem'> | null,
  translate: (key: string) => string,
): string {
  if (!category) return translate('expenseCategories.other');
  if (!category.isSystem) return category.name;

  const defaultName = DEFAULT_EXPENSE_CATEGORIES.find((name) => name === category.name);
  if (!defaultName) return category.name;
  return translate(
    `expenseCategories.${DEFAULT_EXPENSE_CATEGORY_DETAILS[defaultName].translationKey}`,
  );
}

export function getPaymentMethodLabel(
  method: PaymentMethod,
  translate: (key: string) => string,
): string {
  return translate(`payment.${method}`);
}

export function formatExpenseDate(date: string, language: string): string {
  const locale = language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(date));
}
