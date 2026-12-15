import type { FamilyRole } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { ApiResponse } from '@family-expense-manager/shared';
import type { FamilyDetails, FamilySummary } from './types';

interface CreateFamilyResponse {
  family: FamilySummary;
  role: 'admin';
  inviteCode: string;
}

export async function createFamily(input: {
  name: string;
  profileImage?: string | null;
}): Promise<CreateFamilyResponse> {
  const response = await apiClient.post<ApiResponse<CreateFamilyResponse>>('/families', input);
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function joinFamily(inviteCode: string): Promise<void> {
  const response = await apiClient.post<ApiResponse<unknown>>('/families/join', {
    inviteCode: inviteCode.trim().toUpperCase(),
  });
  if (!response.data.success) throw new Error(response.data.message);
}

export async function getFamily(): Promise<FamilyDetails> {
  const response = await apiClient.get<ApiResponse<FamilyDetails>>('/families/me');
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function updateFamily(input: {
  name?: string;
  profileImage?: string | null;
}): Promise<void> {
  await apiClient.patch('/families/me', input);
}

export async function changeMemberRole(memberId: string, role: FamilyRole): Promise<void> {
  await apiClient.patch(`/families/me/members/${memberId}/role`, { role });
}

export async function removeMember(memberId: string): Promise<void> {
  await apiClient.delete(`/families/me/members/${memberId}`);
}

export async function leaveFamily(): Promise<void> {
  await apiClient.post('/families/me/leave');
}

export async function regenerateInviteCode(): Promise<string> {
  const response = await apiClient.post<ApiResponse<{ inviteCode: string }>>(
    '/families/me/regenerate-invite',
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.inviteCode;
}
