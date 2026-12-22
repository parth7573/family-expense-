import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { Allowance, AllowanceDetailResponse, AllowanceTopUp } from './types';

export interface CreateAllowanceInput {
  memberUserId: string;
  name: string;
  amountPaise: number;
  startDate: string;
  endDate?: string;
}

export interface TopUpAllowanceInput {
  amountPaise: number;
  note?: string;
}

export interface UpdateAllowanceInput {
  name?: string;
  endDate?: string | null;
  isActive?: boolean;
}

const allowanceMutationListeners = new Set<() => void>();

export function subscribeToAllowanceMutations(listener: () => void): () => void {
  allowanceMutationListeners.add(listener);
  return () => allowanceMutationListeners.delete(listener);
}

function notifyAllowanceMutation(): void {
  allowanceMutationListeners.forEach((listener) => listener());
}

export async function getAllowances(): Promise<Allowance[]> {
  const response = await apiClient.get<ApiResponse<{ allowances: Allowance[] }>>('/allowances');
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.allowances;
}

export async function getAllowance(allowanceId: string, page = 1): Promise<AllowanceDetailResponse> {
  const response = await apiClient.get<ApiResponse<AllowanceDetailResponse>>(
    `/allowances/${allowanceId}`,
    { params: { page } },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function createAllowance(input: CreateAllowanceInput): Promise<Allowance> {
  const response = await apiClient.post<ApiResponse<{ allowance: Allowance }>>(
    '/allowances',
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyAllowanceMutation();
  return response.data.data.allowance;
}

export async function topUpAllowance(
  allowanceId: string,
  input: TopUpAllowanceInput,
): Promise<AllowanceTopUp> {
  const response = await apiClient.post<ApiResponse<{ topUp: AllowanceTopUp }>>(
    `/allowances/${allowanceId}/top-ups`,
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyAllowanceMutation();
  return response.data.data.topUp;
}

export async function updateAllowance(
  allowanceId: string,
  input: UpdateAllowanceInput,
): Promise<Allowance> {
  const response = await apiClient.patch<ApiResponse<{ allowance: Allowance }>>(
    `/allowances/${allowanceId}`,
    input,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyAllowanceMutation();
  return response.data.data.allowance;
}

export async function deleteAllowance(allowanceId: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<{ allowanceId: string }>>(
    `/allowances/${allowanceId}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
  notifyAllowanceMutation();
}
