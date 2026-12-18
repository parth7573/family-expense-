import type {
  CategoryColorKey,
  CategoryIconKey,
  FamilyDocumentType,
  FamilyRole,
  PaymentMethod,
} from '@family-expense-manager/shared';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profileImage: string | null;
  language: 'en' | 'hi' | 'gu';
}

export interface FamilySummary {
  id: string;
  name: string;
  profileImage: string | null;
  currency: string;
  role?: FamilyRole;
}

export interface FamilyMember {
  memberId: string;
  userId: string;
  name: string;
  profileImage: string | null;
  role: FamilyRole;
  joinedAt: string;
}

export interface FamilyDetails {
  family: FamilySummary & { inviteCode?: string };
  role: FamilyRole;
  members: FamilyMember[];
}

export interface CurrentProfileResponse {
  user: UserProfile;
  family: FamilySummary | null;
  role: FamilyRole | null;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  iconKey: CategoryIconKey;
  colorKey: CategoryColorKey;
  isSystem: boolean;
  isActive: boolean;
}

export interface ExpensePerson {
  id: string;
  name: string;
  profileImage: string | null;
}

export interface Expense {
  id: string;
  familyId: string;
  createdBy: ExpensePerson;
  paidBy: ExpensePerson;
  title: string;
  amountPaise: number;
  categoryId: string;
  category: ExpenseCategory | null;
  description: string | null;
  paymentMethod: PaymentMethod;
  expenseDate: string;
  receipt: ExpenseReceipt | null;
  notes: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ExpenseReceipt {
  url: string;
  thumbnailUrl: string;
  format: string;
  bytes: number;
}

export interface FamilyDocumentImage {
  url?: string;
  thumbnailUrl: string | null;
  format: string;
  bytes: number;
}

export interface FamilyDocument {
  id: string;
  title: string;
  type: FamilyDocumentType;
  image: FamilyDocumentImage;
  notes: string | null;
  expiryDate: string | null;
  expiryStatus: 'expired' | 'expiring' | null;
  reminderEnabled: boolean;
  uploadedBy: { id: string; name: string; profileImage: string | null };
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DocumentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface FamilyDocumentListResponse {
  documents: FamilyDocument[];
  pagination: DocumentPagination;
}

export interface ExpensePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ExpenseListResponse {
  expenses: Expense[];
  pagination: ExpensePagination;
}

export interface DashboardCategoryTotal {
  categoryId: string;
  name: string;
  translationKey: string | null;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  totalPaise: number;
  count: number;
  percent: number;
}

export interface DashboardMemberTotal {
  userId: string;
  name: string;
  avatar: string | null;
  totalPaise: number;
  count: number;
  percent: number;
}

export interface DashboardAddedByCount {
  userId: string;
  name: string;
  avatar: string | null;
  addedByCount: number;
}

export interface DashboardRecentExpense {
  id: string;
  title: string;
  amountPaise: number;
  expenseDate: string;
  category: {
    id: string;
    name: string;
    translationKey: string | null;
    icon: CategoryIconKey;
    color: CategoryColorKey;
  } | null;
  paidBy: { id: string; name: string; avatar: string | null };
}

export interface DashboardDailyTotal {
  date: string;
  totalPaise: number;
}

export interface DashboardSummary {
  totalAllTimePaise: number;
  monthTotalPaise: number;
  todayTotalPaise: number;
  monthTransactionCount: number;
  allTimeTransactionCount: number;
  previousMonthTotalPaise: number;
  percentChange: number | null;
  month: number;
  year: number;
  recent: DashboardRecentExpense[];
  byCategory: DashboardCategoryTotal[];
  byMember: DashboardMemberTotal[];
  addedByCount: DashboardAddedByCount[];
  dailyTotals: DashboardDailyTotal[];
}

export interface MonthlyTrendPoint {
  month: number;
  year: number;
  totalPaise: number;
}

export interface CreateCategoryInput {
  name: string;
  iconKey: CategoryIconKey;
  colorKey: CategoryColorKey;
}

export interface CreateExpenseInput {
  title?: string;
  amountPaise: number;
  categoryId: string;
  paidBy?: string;
  paymentMethod: PaymentMethod;
  expenseDate: string;
  description?: string;
  notes?: string;
  receipt?: { url: string; publicId: string };
}

export type UpdateExpenseInput = Partial<CreateExpenseInput>;

export interface ExpenseFilters {
  page?: number;
  limit?: number;
  search?: string;
  memberId?: string;
  categoryId?: string;
  paymentMethod?: PaymentMethod;
  dateFrom?: string;
  dateTo?: string;
  minAmountPaise?: number;
  maxAmountPaise?: number;
}
