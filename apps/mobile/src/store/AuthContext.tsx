import axios, { type AxiosResponse } from 'axios';
import Constants from 'expo-constants';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  signInWithCredential,
  type User as FirebaseUser,
} from 'firebase/auth';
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
  logoutFromFirebase,
  registerWithEmail,
  resendEmailVerification,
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
  verificationEmail: string | null;
  clearAuthError: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<FirebaseUser>;
  googleLogin: () => Promise<void>;
  verifyEmail: () => Promise<void>;
  resendVerification: () => Promise<void>;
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
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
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

  const login = useCallback(async (email: string, password: string) => {
    authFlowInProgress.current = true;
    setLoading(true);
    setAuthError('');
    try {
      const signedInUser = await loginWithEmail(email, password);
      if (
        signedInUser.providerData.some((provider) => provider.providerId === 'password') &&
        !signedInUser.emailVerified
      ) {
        setVerificationEmail(email);
        const error = new Error('Email verification required.');
        Object.assign(error, { code: 'EMAIL_NOT_VERIFIED' });
        throw error;
      }
      await loadProfile(signedInUser);
    } catch (error) {
      setAuthError(friendlyError(error, i18n.t));
      throw error;
    } finally {
      authFlowInProgress.current = false;
      setLoading(false);
    }
  }, [loadProfile]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    authFlowInProgress.current = true;
    setLoading(true);
    setAuthError('');
    try {
      const signedInUser = await registerWithEmail(name, email, password);
      setVerificationEmail(signedInUser.email ?? email.trim());
      setFirebaseUser(signedInUser);
      return signedInUser;
    } catch (error) {
      setAuthError(friendlyError(error, i18n.t));
      throw error;
    } finally {
      authFlowInProgress.current = false;
      setLoading(false);
    }
  }, []);

  const googleLogin = useCallback(async () => {
    authFlowInProgress.current = true;
    setLoading(true);
    setAuthError('');
    try {
      const GoogleSignin = loadGoogleSignin();
      if (!GoogleSignin) throw new Error('Google sign-in is unavailable in Expo Go.');
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type === 'cancelled') return;
      const idToken = response.data.idToken;
      if (!idToken) throw new Error('Google did not return an ID token.');
      const credential = GoogleAuthProvider.credential(idToken);
      const result = await signInWithCredential(firebaseAuth, credential);
      await loadProfile(result.user);
    } catch (error) {
      if (isGoogleCancel(error)) return;
      setAuthError(friendlyError(error, i18n.t));
      throw error;
    } finally {
      authFlowInProgress.current = false;
      setLoading(false);
    }
  }, [loadProfile]);

  const verifyEmail = useCallback(async () => {
    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) throw new Error('Please log in again.');
    await reload(currentUser);
    if (!currentUser.emailVerified) {
      const error = new Error('Email verification required.');
      Object.assign(error, { code: 'EMAIL_NOT_VERIFIED' });
      throw error;
    }
    await loadProfile(currentUser);
    setVerificationEmail(null);
  }, [loadProfile]);

  const resendVerification = useCallback(async () => {
    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) throw new Error('Please log in again.');
    await resendEmailVerification(currentUser);
  }, []);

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
          if (axios.isAxiosError<{ code?: unknown }>(error) && error.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
            setVerificationEmail(nextUser.email ?? null);
          }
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
    setVerificationEmail(null);
    try {
      const GoogleSignin = loadGoogleSignin();
      await GoogleSignin?.signOut();
    } catch (error) {
      console.warn('Google sign-out failed:', error);
    }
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
      verificationEmail,
      clearAuthError,
      login,
      register,
      googleLogin,
      verifyEmail,
      resendVerification,
      refreshProfile,
      logout,
      deleteAccount,
    }),
    [
      authError,
      verificationEmail,
      clearAuthError,
      deleteAccount,
      family,
      firebaseUser,
      loading,
      login,
      logout,
      refreshProfile,
      register,
      googleLogin,
      verifyEmail,
      resendVerification,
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

type GoogleSigninModule = {
  GoogleSignin: {
    configure: (options: { webClientId: string }) => void;
    hasPlayServices: () => Promise<boolean>;
    signIn: () => Promise<
      | { type: 'success'; data: { idToken: string | null } }
      | { type: 'cancelled' }
    >;
    signOut: () => Promise<void>;
  };
};

function loadGoogleSignin(): GoogleSigninModule['GoogleSignin'] | null {
  if (Constants.executionEnvironment === 'storeClient') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
    const GoogleSignin = module.GoogleSignin;
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    });
    return GoogleSignin;
  } catch (error) {
    console.warn('Google Sign-In module load failed:', error);
    return null;
  }
}

function isGoogleCancel(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error.code === 'SIGN_IN_CANCELLED' || error.code === '12501')
  );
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
