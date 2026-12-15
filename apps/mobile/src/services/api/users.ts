import { apiClient } from './client';

export async function updateMyProfile(input: {
  name?: string;
  phone?: string | null;
  profileImage?: string | null;
  language?: 'en' | 'hi' | 'gu';
}): Promise<void> {
  await apiClient.patch('/users/me', input);
}
