import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { CreateCategoryInput, ExpenseCategory } from './types';

export async function getCategories(): Promise<ExpenseCategory[]> {
  const response =
    await apiClient.get<ApiResponse<{ categories: ExpenseCategory[] }>>('/categories');
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.categories;
}

export async function createCategory(input: CreateCategoryInput): Promise<ExpenseCategory> {
  const response = await apiClient.post<ApiResponse<{ category: ExpenseCategory }>>(
    '/categories',
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.category;
}

export async function updateCategory(
  categoryId: string,
  input: Partial<CreateCategoryInput>,
): Promise<ExpenseCategory> {
  const response = await apiClient.patch<ApiResponse<{ category: ExpenseCategory }>>(
    `/categories/${categoryId}`,
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.category;
}

export async function deleteCategory(
  categoryId: string,
): Promise<{ categoryId: string; isActive: boolean; isDeleted: boolean }> {
  const response = await apiClient.delete<
    ApiResponse<{ categoryId: string; isActive: boolean; isDeleted: boolean }>
  >(`/categories/${categoryId}`);
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}
