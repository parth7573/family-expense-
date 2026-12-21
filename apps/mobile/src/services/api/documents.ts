import axios from 'axios';
import type { ApiResponse, FamilyDocumentType } from '@family-expense-manager/shared';
import { apiClient } from './client';
import type { FamilyDocument, FamilyDocumentListResponse } from './types';

export interface DocumentInput {
  title: string;
  type: FamilyDocumentType;
  notes?: string;
  expiryDate?: string | null;
  reminderEnabled: boolean;
  file?: { uri: string; name: string; type: string };
}

export async function getDocuments(input: {
  page?: number;
  limit?: number;
  type?: FamilyDocumentType | 'bills';
  search?: string;
} = {}): Promise<FamilyDocumentListResponse> {
  const response = await apiClient.get<ApiResponse<FamilyDocumentListResponse>>('/documents', {
    params: input,
  });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export async function getDocument(id: string): Promise<FamilyDocument> {
  const response = await apiClient.get<ApiResponse<{ document: FamilyDocument }>>(
    `/documents/${id}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.document;
}

export async function createDocument(
  input: DocumentInput,
  onProgress?: (progress: number) => void,
): Promise<FamilyDocument> {
  if (!input.file) throw new Error('Choose a file to upload.');
  try {
    const response = await apiClient.post<ApiResponse<{ document: FamilyDocument }>>(
      '/documents',
      buildDocumentForm(input),
      {
        onUploadProgress: (event) => {
          if (event.total) onProgress?.(event.loaded / event.total);
        },
      },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data.document;
  } catch (error) {
    logDocumentUploadError('POST /documents', error);
    throw error;
  }
}

export async function updateDocument(
  id: string,
  input: Omit<DocumentInput, 'file'> & { file?: DocumentInput['file'] },
  onProgress?: (progress: number) => void,
): Promise<FamilyDocument> {
  try {
    const response = await apiClient.patch<ApiResponse<{ document: FamilyDocument }>>(
      `/documents/${id}`,
      buildDocumentForm(input),
      {
        onUploadProgress: (event) => {
          if (event.total) onProgress?.(event.loaded / event.total);
        },
      },
    );
    if (!response.data.success) throw new Error(response.data.message);
    return response.data.data.document;
  } catch (error) {
    logDocumentUploadError(`PATCH /documents/${id}`, error);
    throw error;
  }
}

export async function deleteDocument(id: string): Promise<void> {
  const response = await apiClient.delete<ApiResponse<{ documentId: string; isDeleted: boolean }>>(
    `/documents/${id}`,
  );
  if (!response.data.success) throw new Error(response.data.message);
}

function buildDocumentForm(input: DocumentInput): FormData {
  const form = new FormData();
  form.append('title', input.title);
  form.append('type', input.type);
  form.append('notes', input.notes ?? '');
  if (input.expiryDate !== undefined) form.append('expiryDate', input.expiryDate ?? '');
  form.append('reminderEnabled', String(input.reminderEnabled));
  if (input.file) {
    const isPdf = input.file.type.toLowerCase() === 'application/pdf';
    const name =
      isPdf && !/\.pdf$/i.test(input.file.name)
        ? `${input.file.name}.pdf`
        : input.file.name;
    form.append(
      'file',
      {
        uri: input.file.uri,
        name,
        type: isPdf ? 'application/pdf' : input.file.type,
      } as unknown as Blob,
    );
  }
  return form;
}

function logDocumentUploadError(operation: string, error: unknown): void {
  if (axios.isAxiosError(error)) {
    console.error(`[documents] ${operation} failed`, {
      status: error.response?.status ?? null,
      code: error.response?.data?.code ?? error.code ?? null,
      response: redactDiagnostic(error.response?.data ?? null),
    });
    return;
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[documents] ${operation} failed`, {
    error: redactDiagnostic(message),
  });
}

function redactDiagnostic(value: unknown, key = ''): unknown {
  if (/(authorization|token|secret|signature|api.?key|password|url|uri|buffer|file)/i.test(key)) {
    return '[redacted]';
  }
  if (typeof value === 'string') {
    return value
      .replace(/(?:https?|file|content):\/\/[^\s"'<>]+/gi, '[redacted-url]')
      .replace(
        /\b(api[_-]?key|api[_-]?secret|signature|token|password)\s*[:=]\s*[^,\s;&]+/gi,
        '$1=[redacted]',
      )
      .replace(/Bearer\s+[A-Za-z0-9._~+/-]+/gi, 'Bearer [redacted]');
  }
  if (Array.isArray(value)) return value.map((item) => redactDiagnostic(item));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([field, item]) => [field, redactDiagnostic(item, field)]),
    );
  }
  return value;
}
