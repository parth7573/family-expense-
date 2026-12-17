import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { DashboardSummary, MonthlyTrendPoint } from './types';

export async function getDashboardSummary(month: number, year: number): Promise<DashboardSummary> {
  const response = await apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary', {
    params: { month, year },
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getMonthlyTrend(months = 6): Promise<MonthlyTrendPoint[]> {
  const response = await apiClient.get<ApiResponse<{ months: MonthlyTrendPoint[] }>>(
    '/dashboard/monthly-trend',
    { params: { months } },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.months;
}
