import type { ApiResponse } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { DashboardHomeExtras, DashboardSummary, MonthlyTrendPoint } from './types';

export async function getDashboardSummary(month: number, year: number): Promise<DashboardSummary> {
  const response = await apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary', {
    params: { month, year },
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getDashboardHomeExtras(
  month: number,
  year: number,
): Promise<DashboardHomeExtras> {
  const response = await apiClient.get<ApiResponse<DashboardHomeExtras>>('/dashboard/home-extras', {
    params: { month, year },
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getMonthlyTrend(
  months = 6,
  month?: number,
  year?: number,
): Promise<MonthlyTrendPoint[]> {
  const response = await apiClient.get<ApiResponse<{ months: MonthlyTrendPoint[] }>>(
    '/dashboard/monthly-trend',
    {
      params: {
        months,
        ...(month !== undefined && year !== undefined ? { month, year } : {}),
      },
    },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.months;
}
