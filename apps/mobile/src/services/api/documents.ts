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
  const response = await apiClient.post<ApiResponse<{ document: FamilyDocument }>>(
    '/documents',
    buildDocumentForm(input),
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(event.loaded / event.total);
      },
    },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.document;
}

export async function updateDocument(
  id: string,
  input: Omit<DocumentInput, 'file'> & { file?: DocumentInput['file'] },
  onProgress?: (progress: number) => void,
): Promise<FamilyDocument> {
  const response = await apiClient.patch<ApiResponse<{ document: FamilyDocument }>>(
    `/documents/${id}`,
    buildDocumentForm(input),
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(event.loaded / event.total);
      },
    },
  );
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data.document;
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
    form.append(
      'file',
      {
        uri: input.file.uri,
        name: input.file.name,
        type: input.file.type,
      } as unknown as Blob,
    );
  }
  return form;
}
