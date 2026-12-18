import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type {
  CreateExpenseInput,
  Expense,
  ExpenseFilters,
  ExpenseListResponse,
  UpdateExpenseInput,
} from './types';
import type { ExpenseReceipt } from './types';

const expenseMutationListeners = new Set<() => void>();

export function subscribeToExpenseMutations(listener: () => void): () => void {
  expenseMutationListeners.add(listener);
  return () => expenseMutationListeners.delete(listener);
}

function notifyExpenseMutation(): void {
  expenseMutationListeners.forEach((listener) => listener());
}

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const response = await apiClient.post<ApiResponse<{ expense: Expense }>>('/expenses', input);
  if (!response.data.success) throw new Error(response.data.message);
  notifyExpenseMutation();
  return response.data.data.expense;
}

export async function getExpenses(filters: ExpenseFilters = {}): Promise<ExpenseListResponse> {
  const response = await apiClient.get<ApiResponse<ExpenseListResponse>>('/expenses', {
    params: filters,
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getExpense(expenseId: string): Promise<Expense> {
  const response = await apiClient.get<ApiResponse<{ expense: Expense }>>(`/expenses/${expenseId}`);
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.expense;
}

export async function updateExpense(
  expenseId: string,
  input: UpdateExpenseInput,
): Promise<Expense> {
  const response = await apiClient.patch<ApiResponse<{ expense: Expense }>>(
    `/expenses/${expenseId}`,
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyExpenseMutation();
  return response.data.data.expense;
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<{ expenseId: string; isDeleted: boolean }>>(
    `/expenses/${expenseId}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyExpenseMutation();
}

export async function uploadExpenseReceipt(
  expenseId: string,
  file: { uri: string; name: string; type: string },
  onProgress?: (progress: number) => void,
): Promise<ExpenseReceipt> {
  const form = new FormData();
  form.append('file', { ...file } as unknown as Blob);
  const response = await apiClient.post<ApiResponse<{ expense: Expense }>>(
    `/expenses/${expenseId}/receipt`,
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(event.loaded / event.total);
      },
    },
  );
  if (!response.data.success || !response.data.data.expense.receipt) {
    throw new Error(response.data.success ? 'Receipt upload returned no image.' : response.data.message);
  }
  notifyExpenseMutation();
  return response.data.data.expense.receipt;
}

export async function deleteExpenseReceipt(expenseId: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<{ expense: Expense }>>(
    `/expenses/${expenseId}/receipt`,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyExpenseMutation();
}
