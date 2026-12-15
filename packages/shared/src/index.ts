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
