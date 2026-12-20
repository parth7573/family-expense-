import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getBudget,
  subscribeToBudgetMutations,
} from '../services/api/budgets';
import { subscribeToExpenseMutations } from '../services/api/expenses';
import type { BudgetSummary } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export function useBudget(month: number, year: number) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [data, setData] = useState<BudgetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestVersion, setRequestVersion] = useState(0);

  const refresh = useCallback(() => setRequestVersion((value) => value + 1), []);

  useEffect(() => {
    const unsubscribeExpenses = subscribeToExpenseMutations(refresh);
    const unsubscribeBudgets = subscribeToBudgetMutations(refresh);
    return () => {
      unsubscribeExpenses();
      unsubscribeBudgets();
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void getBudget(month, year)
      .then((nextData) => {
        if (active) setData(nextData);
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
  }, [month, requestVersion, year]);

  return { data, loading, error, refresh };
}
