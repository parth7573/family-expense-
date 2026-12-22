import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getAllowance,
  getAllowances,
  subscribeToAllowanceMutations,
} from '../services/api/allowances';
import { subscribeToExpenseMutations } from '../services/api/expenses';
import type { Allowance, AllowanceDetailResponse } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export function useAllowances() {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [allowances, setAllowances] = useState<Allowance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const unsubscribeAllowances = subscribeToAllowanceMutations(refresh);
    const unsubscribeExpenses = subscribeToExpenseMutations(refresh);
    return () => {
      unsubscribeAllowances();
      unsubscribeExpenses();
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void getAllowances()
      .then((result) => {
        if (active) setAllowances(result);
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
  }, [revision]);

  return { allowances, loading, error, refresh };
}

export function useAllowanceDetail(allowanceId: string) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [data, setData] = useState<AllowanceDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const unsubscribeAllowances = subscribeToAllowanceMutations(refresh);
    const unsubscribeExpenses = subscribeToExpenseMutations(refresh);
    return () => {
      unsubscribeAllowances();
      unsubscribeExpenses();
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void getAllowance(allowanceId)
      .then((result) => {
        if (active) setData(result);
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
  }, [allowanceId, revision]);

  const loadMore = useCallback(async () => {
    const current = data;
    if (!current?.pagination.hasNextPage || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await getAllowance(allowanceId, current.pagination.page + 1);
      setData((value) =>
        value
          ? {
              ...value,
              expenses: [...value.expenses, ...next.expenses],
              pagination: next.pagination,
            }
          : next,
      );
    } catch (loadError) {
      setError(friendlyError(loadError, translateRef.current));
    } finally {
      setLoadingMore(false);
    }
  }, [allowanceId, data, loadingMore]);

  return { data, loading, loadingMore, error, refresh, loadMore };
}
