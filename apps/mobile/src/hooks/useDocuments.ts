import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FamilyDocumentType } from '@family-expense-manager/shared';
import { getDocuments } from '../services/api/documents';
import type { FamilyDocument, DocumentPagination } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export type DocumentFilter = FamilyDocumentType | 'bills' | '';

export function useDocuments(search: string, type: DocumentFilter) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [documents, setDocuments] = useState<FamilyDocument[]>([]);
  const [pagination, setPagination] = useState<DocumentPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const loadMore = useCallback(async () => {
    if (!pagination?.hasNextPage || loadingMore) return;
    setLoadingMore(true);
    try {
      const result = await getDocuments({
        page: pagination.page + 1,
        type: type || undefined,
        search: search.trim() || undefined,
      });
      setDocuments((current) => [...current, ...result.documents]);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(friendlyError(loadError, translateRef.current));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, pagination, search, type]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void getDocuments({ page: 1, type: type || undefined, search: search.trim() || undefined })
      .then((result) => {
        if (!active) return;
        setDocuments(result.documents);
        setPagination(result.pagination);
      })
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, translateRef.current));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision, search, type]);

  return { documents, loading, loadingMore, error, refresh, loadMore };
}
