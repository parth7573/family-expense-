import axios, { type AxiosResponse } from 'axios';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { apiClient, isMissingProfileError } from '../services/api/client';
import {
  loginWithEmail,
  loginWithGoogle as signInWithGoogleFirebase,
  logoutFromFirebase,
  registerWithEmail,
} from '../services/api/auth';
import { getFamily } from '../services/api/families';
import { firebaseAuth } from '../services/firebase';
import i18n from '../i18n';
import { friendlyError } from '../utils/friendlyError';
import type { ApiResponse } from '@family-expense-manager/shared';
import type { CurrentProfileResponse, FamilyDetails, UserProfile } from '../services/api/types';
import { useDeviceRegistration } from '../hooks/useDeviceRegistration';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  user: UserProfile | null;
  family: FamilyDetails | null;
  loading: boolean;
  authError: string;
  clearAuthError: () => void;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [family, setFamily] = useState<FamilyDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const authFlowInProgress = useRef(false);
  useDeviceRegistration(Boolean(firebaseUser));

  const loadProfile = useCallback(async (signedInUser: FirebaseUser, nameForUser?: string) => {
    const getCurrentProfile = () =>
      logApiRequest('GET', '/users/me', () =>
        apiClient.get<ApiResponse<CurrentProfileResponse>>('/users/me'),
      );

    let response: AxiosResponse<ApiResponse<CurrentProfileResponse>>;
    try {
      response = await getCurrentProfile();
    } catch (error) {
      if (!isMissingProfileError(error)) throw error;

      await registerProfile(signedInUser, nameForUser ?? getDisplayName(signedInUser));
      response = await getCurrentProfile();
    }

    if (!response.data.success) throw new Error(response.data.message);

    const profile = response.data.data;
    if (i18n.language.split('-')[0] !== profile.user.language) {
      await i18n.changeLanguage(profile.user.language);
    }
    const currentFamily = profile.family ? await getFamily() : null;
    setUser(profile.user);
    setFamily(currentFamily);
    setFirebaseUser(signedInUser);
  }, []);

  const completeSignIn = useCallback(
    async (
      authenticate: () => Promise<FirebaseUser>,
      nameForUser: (signedInUser: FirebaseUser) => string,
      registerProfileFirst: boolean,
    ) => {
      authFlowInProgress.current = true;
      setLoading(true);
      setAuthError('');
      try {
        const signedInUser = await authenticate();
        const name = nameForUser(signedInUser);
        if (registerProfileFirst) await registerProfile(signedInUser, name);
        await loadProfile(signedInUser, name);
      } catch (error) {
        setAuthError(friendlyError(error, i18n.t));
        throw error;
      } finally {
        authFlowInProgress.current = false;
        setLoading(false);
      }
    },
    [loadProfile],
  );

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      if (!active) return;
      setFirebaseUser(nextUser);

      if (!nextUser) {
        setUser(null);
        setFamily(null);
        setLoading(false);
        return;
      }

      if (authFlowInProgress.current) return;

      setLoading(true);
      void loadProfile(nextUser)
        .catch((error: unknown) => {
          console.error('Unable to restore the signed-in profile:', error);
          setAuthError(friendlyError(error, i18n.t));
          setUser(null);
          setFamily(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const login = useCallback(
    async (email: string, password: string) =>
      completeSignIn(() => loginWithEmail(email, password), getDisplayName, false),
    [completeSignIn],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) =>
      completeSignIn(
        () => registerWithEmail(name, email, password),
        () => name,
        true,
      ),
    [completeSignIn],
  );

  const loginWithGoogle = useCallback(async () => {
    authFlowInProgress.current = true;
    setLoading(true);
    setAuthError('');
    try {
      const signedInUser = await signInWithGoogleFirebase();
      if (!signedInUser) return;
      await loadProfile(signedInUser, getDisplayName(signedInUser));
    } catch (error) {
      setAuthError(friendlyError(error, i18n.t));
      throw error;
    } finally {
      authFlowInProgress.current = false;
      setLoading(false);
    }
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) return;
    setLoading(true);
    try {
      await loadProfile(currentUser);
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  const logout = useCallback(async () => {
    setAuthError('');
    await logoutFromFirebase();
  }, []);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  const deleteAccount = useCallback(async () => {
    await apiClient.delete('/users/me');
    await logoutFromFirebase();
  }, []);

  const value = useMemo(
    () => ({
      firebaseUser,
      user,
      family,
      loading,
      authError,
      clearAuthError,
      login,
      loginWithGoogle,
      register,
      refreshProfile,
      logout,
      deleteAccount,
    }),
    [
      authError,
      clearAuthError,
      deleteAccount,
      family,
      firebaseUser,
      loading,
      login,
      loginWithGoogle,
      logout,
      refreshProfile,
      register,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}

function getDisplayName(signedInUser: FirebaseUser): string {
  return signedInUser.displayName?.trim() || signedInUser.email?.split('@')[0] || 'Family member';
}

async function registerProfile(signedInUser: FirebaseUser, name: string): Promise<void> {
  const email = signedInUser.email;
  if (!email) throw new Error('Your Firebase account does not have an email address.');

  const preferredLanguage = i18n.language.split('-')[0];
  const language = ['en', 'hi', 'gu'].includes(preferredLanguage)
    ? (preferredLanguage as 'en' | 'hi' | 'gu')
    : 'en';
  const response = await logApiRequest('POST', '/auth/register-profile', () =>
    apiClient.post<ApiResponse<unknown>>('/auth/register-profile', { name, email, language }),
  );
  if (!response.data.success) throw new Error(response.data.message);
}

async function logApiRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  request: () => Promise<AxiosResponse<T>>,
): Promise<AxiosResponse<T>> {
  try {
    const response = await request();
    console.log(`[AuthContext] ${method} ${path} response`, {
      status: response.status,
      body: response.data,
    });
    return response;
  } catch (error) {
    const isAxiosError = axios.isAxiosError(error);
    console.error(`[AuthContext] ${method} ${path} error`, {
      status: isAxiosError ? (error.response?.status ?? null) : null,
      body: isAxiosError ? (error.response?.data ?? null) : null,
      message: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
