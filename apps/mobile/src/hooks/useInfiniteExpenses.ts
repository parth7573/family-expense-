import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getExpenses } from '../services/api/expenses';
import type { Expense, ExpenseFilters, ExpensePagination } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

const PAGE_SIZE = 20;

export function useInfiniteExpenses(filters: ExpenseFilters) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [pagination, setPagination] = useState<ExpensePagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    setExpenses([]);
    setPagination(null);
    setError('');
    setLoading(true);

    void getExpenses({ ...filters, page: 1, limit: PAGE_SIZE })
      .then((result) => {
        if (requestId.current !== currentRequest) return;
        setExpenses(result.expenses);
        setPagination(result.pagination);
      })
      .catch((loadError: unknown) => {
        if (requestId.current === currentRequest) {
          setError(friendlyError(loadError, translateRef.current));
        }
      })
      .finally(() => {
        if (requestId.current === currentRequest) setLoading(false);
      });

    return () => {
      requestId.current += 1;
    };
  }, [
    filters.search,
    filters.memberId,
    filters.categoryId,
    filters.paymentMethod,
    filters.dateFrom,
    filters.dateTo,
    filters.minAmountPaise,
    filters.maxAmountPaise,
    refreshVersion,
  ]);

  const loadMore = useCallback(async () => {
    if (!pagination?.hasNextPage || loading || loadingMoreRef.current) return;
    const nextPage = pagination.page + 1;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError('');
    try {
      const result = await getExpenses({
        ...filters,
        page: nextPage,
        limit: PAGE_SIZE,
      });
      setExpenses((current) => [...current, ...result.expenses]);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(friendlyError(loadError, translateRef.current));
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [filters, loading, pagination]);

  const refresh = useCallback(() => {
    setRefreshVersion((current) => current + 1);
  }, []);

  return {
    expenses,
    pagination,
    loading,
    loadingMore,
    error,
    refresh,
    loadMore,
  };
}
