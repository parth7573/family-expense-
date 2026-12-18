import * as FileSystem from 'expo-file-system/legacy';
import { apiClient } from './client';
import { firebaseAuth } from '../firebase';
import type { MonthlyReport, YearlyReport } from './types';

export async function getMonthlyReport(month: number, year: number): Promise<MonthlyReport> {
  const response = await apiClient.get<{ success: boolean; message: string; data: MonthlyReport }>(
    '/reports/monthly',
    { params: { month, year } },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getYearlyReport(year: number): Promise<YearlyReport> {
  const response = await apiClient.get<{ success: boolean; message: string; data: YearlyReport }>(
    '/reports/yearly',
    { params: { year } },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function downloadMonthlyExport(
  format: 'pdf' | 'csv',
  month: number,
  year: number,
): Promise<string> {
  const token = await firebaseAuth.currentUser?.getIdToken();
  if (!token) throw new Error('A signed-in session is required to export reports.');
  const fileName = `family-report-${year}-${month.toString().padStart(2, '0')}.${format}`;
  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) throw new Error('The device cache is unavailable for report exports.');
  const url = apiClient.getUri({
    url: `/reports/monthly/export.${format}`,
    params: { month, year },
  });
  const result = await FileSystem.downloadAsync(
    url,
    `${cacheDirectory}${fileName}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`The report export failed with HTTP ${result.status}.`);
  }
  return result.uri;
}
