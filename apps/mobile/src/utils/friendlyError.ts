import axios from 'axios';
import type { TFunction } from 'i18next';

const apiMessageKeys: Record<string, string> = {
  'That family code was not found. Check it and try again.': 'errors.familyCodeNotFound',
  'You already belong to an active family.': 'errors.alreadyInFamily',
  'Transfer admin access to another family member before deleting your account.':
    'errors.lastAdminDelete',
  'Transfer admin access to another family member before leaving.': 'errors.lastAdminLeave',
  'Promote another family member before removing the last admin.': 'errors.lastAdminRemove',
  'A family must have at least one admin.': 'errors.lastAdminRole',
  'A category with this name already exists.': 'errors.categoryExists',
  'Choose an active category from this family.': 'errors.categoryUnavailable',
  'Choose an active member of this family.': 'errors.paidByUnavailable',
  'The selected family member is not available.': 'errors.memberUnavailable',
  'You can only change expenses you added.': 'errors.expensePermission',
  'Expense not found.': 'errors.expenseNotFound',
  'You can only change documents you uploaded.': 'errors.documentPermission',
  'Document not found.': 'errors.documentNotFound',
  'This family has reached the 200 document limit.': 'errors.documentLimit',
  'This file does not match a supported image or PDF type.': 'errors.invalidDocumentFile',
  'Images must be 5 MB or smaller.': 'errors.imageTooLarge',
  'PDF files must be 10 MB or smaller.': 'errors.pdfTooLarge',
  'Files must be 10 MB or smaller.': 'errors.uploadTooLarge',
  'Receipts must be JPEG, PNG, or WebP images.': 'errors.receiptImageOnly',
};

const firebaseCodeKeys: Record<string, string> = {
  'auth/email-already-in-use': 'errors.emailInUse',
  'auth/wrong-password': 'errors.wrongPassword',
  'auth/user-not-found': 'errors.userNotFound',
  'auth/invalid-credential': 'errors.invalidCredential',
  'auth/weak-password': 'errors.weakPassword',
  'auth/invalid-email': 'errors.invalidEmailFirebase',
  'auth/network-request-failed': 'errors.network',
  'auth/too-many-requests': 'errors.tooManyRequests',
};

export function friendlyError(error: unknown, t: TFunction): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (!error.response) return `${t('errors.network')} (no HTTP status)`;

    const message = error.response.data?.message;
    const key = message ? apiMessageKeys[message] : undefined;
    const friendlyMessage = key
      ? t(key)
      : error.response.status === 401
        ? t('errors.invalidCredential')
        : error.response.status === 429
          ? t('errors.tooManyRequests')
          : t('errors.server');

    return `${friendlyMessage} (HTTP ${error.response.status})`;
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const key = firebaseCodeKeys[String(error.code)];
    if (key) return t(key);
  }

  return t('errors.server');
}
