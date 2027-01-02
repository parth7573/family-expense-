import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from '@firebase/auth';
import { firebaseAuth } from '../firebase';

export async function registerWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<User> {
  const credentials = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  await updateProfile(credentials.user, { displayName: name.trim() });
  await sendEmailVerification(credentials.user);
  return credentials.user;
}

export async function resendEmailVerification(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credentials = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return credentials.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function logoutFromFirebase(): Promise<void> {
  await signOut(firebaseAuth);
}
