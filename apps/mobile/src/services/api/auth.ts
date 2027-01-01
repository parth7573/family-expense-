import Constants from 'expo-constants';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Platform } from 'react-native';
import { firebaseAuth } from '../firebase';

type GoogleSigninModule = {
  GoogleSignin: {
    configure: (options: { webClientId: string }) => void;
    hasPlayServices: (options: { showPlayServicesUpdateDialog: boolean }) => Promise<boolean>;
    signIn: () => Promise<{ type: string; data: { idToken: string | null } | null }>;
    signOut: () => Promise<null>;
  };
  isSuccessResponse: (response: { type: string }) => boolean;
};

let googleConfigured = false;

function isExpoGo(): boolean {
  return (
    Constants.executionEnvironment === 'storeClient' ||
    (Constants.appOwnership === 'expo' && Constants.executionEnvironment !== 'standalone')
  );
}

function loadGoogleSignin(): GoogleSigninModule | null {
  if (Platform.OS === 'web' || isExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  } catch {
    return null;
  }
}

function ensureGoogleConfigured(googleModule: GoogleSigninModule): void {
  if (googleConfigured) return;

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId || webClientId.includes('your-google-web-client-id')) {
    throw new Error('Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in apps/mobile/.env.');
  }

  googleModule.GoogleSignin.configure({
    webClientId,
  });
  googleConfigured = true;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<User> {
  const credentials = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  await updateProfile(credentials.user, { displayName: name.trim() });
  return credentials.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credentials = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return credentials.user;
}

export async function loginWithGoogle(): Promise<User | null> {
  if (Platform.OS === 'web') {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(firebaseAuth, provider);
    return result.user;
  }

  const googleModule = loadGoogleSignin();
  if (!googleModule) {
    throw new Error(
      'Google Sign-In requires an Expo development build (it is not supported in Expo Go).',
    );
  }

  ensureGoogleConfigured(googleModule);
  await googleModule.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const response = await googleModule.GoogleSignin.signIn();
  if (!googleModule.isSuccessResponse(response)) {
    return null;
  }

  const idToken = response.data?.idToken;
  if (!idToken) {
    throw new Error(
      'Google Sign-In did not return an ID token. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.',
    );
  }

  const credential = GoogleAuthProvider.credential(idToken);
  const userCredentials = await signInWithCredential(firebaseAuth, credential);
  return userCredentials.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function logoutFromFirebase(): Promise<void> {
  const googleModule = googleConfigured ? loadGoogleSignin() : null;
  await Promise.allSettled([
    signOut(firebaseAuth),
    googleModule ? googleModule.GoogleSignin.signOut() : Promise.resolve(),
  ]);
}
