import axios from 'axios';
import { signOut } from '@firebase/auth';
import { firebaseAuth } from '../firebase';

const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  const user = firebaseAuth.currentUser;
  if (user) {
    config.headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  return config;
});

export function isMissingProfileError(error: unknown): boolean {
  if (!axios.isAxiosError<{ message?: unknown }>(error)) return false;

  const status = error.response?.status;
  const message = error.response?.data?.message;
  return (
    status === 404 ||
    (status === 401 && typeof message === 'string' && /profile.{0,30}not found/i.test(message))
  );
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !isMissingProfileError(error) &&
      firebaseAuth.currentUser
    ) {
      await signOut(firebaseAuth).catch((signOutError: unknown) => {
        console.error('Could not clear the expired Firebase session:', signOutError);
      });
    }
    return Promise.reject(error);
  },
);
