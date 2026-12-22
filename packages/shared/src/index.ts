export const FAMILY_ROLES = ['admin', 'member'] as const;
export type FamilyRole = (typeof FAMILY_ROLES)[number];

export const FAMILY_MEMBER_STATUSES = ['active', 'removed'] as const;
export type FamilyMemberStatus = (typeof FAMILY_MEMBER_STATUSES)[number];

export const PAYMENT_METHODS = [
  'cash',
  'upi',
  'debit_card',
  'credit_card',
  'bank_transfer',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CATEGORY_COLOR_KEYS = ['lavender', 'peach', 'mint', 'sky', 'butter', 'rose'] as const;
export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export const CATEGORY_ICON_KEYS = [
  'cart-outline',
  'flash-outline',
  'water-outline',
  'wifi',
  'home-outline',
  'medical-bag',
  'school-outline',
  'shopping-outline',
  'bus',
  'gas-station-outline',
  'movie-open-outline',
  'food-outline',
  'home-city-outline',
  'dots-horizontal-circle-outline',
  'tag-outline',
  'star-outline',
  'heart-outline',
  'gift-outline',
  'cash',
] as const;
export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const FAMILY_DOCUMENT_TYPES = [
  'electricity_bill',
  'water_bill',
  'internet_bill',
  'id_proof',
  'insurance',
  'warranty',
  'property',
  'medical',
  'other',
] as const;
export type FamilyDocumentType = (typeof FAMILY_DOCUMENT_TYPES)[number];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Grocery',
  'Electricity',
  'Water Bill',
  'Internet and Wi-Fi',
  'Rent',
  'Medical',
  'Education',
  'Shopping',
  'Transportation',
  'Fuel',
  'Entertainment',
  'Food',
  'Household',
  'Other',
] as const;
export type DefaultExpenseCategory = (typeof DEFAULT_EXPENSE_CATEGORIES)[number];

export const DEFAULT_EXPENSE_CATEGORY_DETAILS: Record<
  DefaultExpenseCategory,
  {
    translationKey: string;
    iconKey: CategoryIconKey;
    colorKey: CategoryColorKey;
  }
> = {
  Grocery: { translationKey: 'grocery', iconKey: 'cart-outline', colorKey: 'mint' },
  Electricity: { translationKey: 'electricity', iconKey: 'flash-outline', colorKey: 'butter' },
  'Water Bill': { translationKey: 'waterBill', iconKey: 'water-outline', colorKey: 'sky' },
  'Internet and Wi-Fi': { translationKey: 'internet', iconKey: 'wifi', colorKey: 'lavender' },
  Rent: { translationKey: 'rent', iconKey: 'home-outline', colorKey: 'peach' },
  Medical: { translationKey: 'medical', iconKey: 'medical-bag', colorKey: 'rose' },
  Education: { translationKey: 'education', iconKey: 'school-outline', colorKey: 'sky' },
  Shopping: { translationKey: 'shopping', iconKey: 'shopping-outline', colorKey: 'lavender' },
  Transportation: { translationKey: 'transportation', iconKey: 'bus', colorKey: 'mint' },
  Fuel: { translationKey: 'fuel', iconKey: 'gas-station-outline', colorKey: 'butter' },
  Entertainment: {
    translationKey: 'entertainment',
    iconKey: 'movie-open-outline',
    colorKey: 'rose',
  },
  Food: { translationKey: 'food', iconKey: 'food-outline', colorKey: 'peach' },
  Household: { translationKey: 'household', iconKey: 'home-city-outline', colorKey: 'lavender' },
  Other: {
    translationKey: 'other',
    iconKey: 'dots-horizontal-circle-outline',
    colorKey: 'butter',
  },
};

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors: unknown[];
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export { getReportWeekDateRange } from './reportDateRanges';
export type { ReportWeekDateRange } from './reportDateRanges';
