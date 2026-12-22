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
  'Choose an active allowance from this family.': 'errors.allowanceUnavailable',
  'This allowance belongs to another family member.': 'errors.allowanceOwnerOnly',
  'You can only use your own allowance.': 'errors.allowanceOwnOnly',
  'This allowance is outside its active date range.': 'errors.allowanceDateRange',
  'You can only change expenses you added.': 'errors.expensePermission',
  'Expense not found.': 'errors.expenseNotFound',
  'You can only change documents you uploaded.': 'errors.documentPermission',
  'Document not found.': 'errors.documentNotFound',
  'This family has reached the 200 document limit.': 'errors.documentLimit',
  'This file does not match a supported image or PDF type.': 'errors.invalidDocumentFile',
  'Choose a JPEG, PNG, WebP image, or PDF file.': 'errors.invalidDocumentFile',
  'Choose a document file to upload.': 'documents.fileRequired',
  'Images must be 5 MB or smaller.': 'errors.imageTooLarge',
  'PDF files must be 10 MB or smaller.': 'errors.pdfTooLarge',
  'Files must be 10 MB or smaller.': 'errors.uploadTooLarge',
  'Receipts must be JPEG, PNG, or WebP images.': 'errors.receiptImageOnly',
};

const localErrorKeys: Record<string, string> = {
  'Could not access the selected PDF file.': 'documents.pdfReadFailed',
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
  if (
    axios.isAxiosError<{
      message?: unknown;
      errors?: unknown;
      code?: unknown;
    }>(error)
  ) {
    if (!error.response) return `${t('errors.network')} (no HTTP status)`;

    const { message, errors, code } = error.response.data ?? {};
    const messages = [message, ...getErrorMessages(errors)].filter(
      (value): value is string => typeof value === 'string',
    );
    const knownKey = messages
      .map((item) => apiMessageKeys[item])
      .find((item): item is string => Boolean(item));
    const isDocumentUpload = (error.config?.url ?? '').split('?')[0].includes('/documents');
    const isKnownDocumentUploadFailure = String(code ?? error.code) === '4000' && isDocumentUpload;
    const status = error.response.status;

    if (isKnownDocumentUploadFailure) {
      return `${t('documents.uploadFailed')} (HTTP ${status}, code 4000)`;
    }
    if (isDocumentUpload && status === 400 && message === 'Database validation failed.') {
      return `${t('documents.uploadFailed')} (HTTP ${status})`;
    }

    const backendMessage = messages.find(
      (item) =>
        item !== 'An unexpected error occurred.' &&
        item !== 'Request validation failed.',
    );
    const friendlyMessage = knownKey
      ? t(knownKey)
      : status === 401
        ? t('errors.invalidCredential')
        : status === 429
          ? t('errors.tooManyRequests')
          : status === 400
            ? backendMessage ?? t('errors.requestInvalid')
            : t('errors.server');
    const codeSuffix = code === undefined ? '' : `, code ${String(code)}`;

    return `${friendlyMessage} (HTTP ${status}${codeSuffix})`;
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    if (code === '4000') return t('documents.uploadFailed');
    const key = firebaseCodeKeys[code];
    if (key) return t(key);
  }

  if (error instanceof Error) {
    const key = localErrorKeys[error.message];
    if (key) return t(key);
  }

  return t('errors.server');
}

function getErrorMessages(errors: unknown): string[] {
  if (!Array.isArray(errors)) return [];
  return errors.flatMap((item) => {
    if (typeof item === 'string') return [item];
    if (typeof item !== 'object' || item === null || !('message' in item)) return [];
    const message = (item as { message?: unknown }).message;
    return typeof message === 'string' ? [message] : [];
  });
}
