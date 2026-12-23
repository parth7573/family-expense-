import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { BudgetPreview, BudgetSummary, FamilyBudget } from './types';

const budgetMutationListeners = new Set<() => void>();

export interface BudgetInput {
  month: number;
  year: number;
  totalBudgetPaise: number;
  memberLimits: { userId: string; limitPaise: number }[];
}

export function subscribeToBudgetMutations(listener: () => void): () => void {
  budgetMutationListeners.add(listener);
  return () => budgetMutationListeners.delete(listener);
}

function notifyBudgetMutation(): void {
  budgetMutationListeners.forEach((listener) => listener());
}

export async function getBudget(month: number, year: number): Promise<BudgetSummary> {
  const response = await apiClient.get<ApiResponse<BudgetSummary>>('/budgets', {
    params: { month, year },
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function saveBudget(input: BudgetInput): Promise<FamilyBudget> {
  const response = await apiClient.put<ApiResponse<{ budget: FamilyBudget }>>('/budgets', input);
  if (!response.data.success) throw new Error(response.data.message);
  notifyBudgetMutation();
  return response.data.data.budget;
}

export async function copyPreviousBudget(month: number, year: number): Promise<FamilyBudget> {
  const response = await apiClient.post<ApiResponse<{ budget: FamilyBudget }>>(
    '/budgets/copy-previous',
    { month, year },
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyBudgetMutation();
  return response.data.data.budget;
}

export async function previewBudgetImpact(input: {
  amountPaise: number;
  paidBy?: string;
  expenseDate: string;
  excludeExpenseId?: string;
}): Promise<BudgetPreview> {
  const response = await apiClient.post<ApiResponse<BudgetPreview>>('/budgets/preview', input);
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}
