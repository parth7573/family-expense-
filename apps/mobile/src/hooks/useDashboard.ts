import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDashboardHomeExtras, getDashboardSummary } from '../services/api/dashboard';
import { subscribeToAllowanceMutations } from '../services/api/allowances';
import { subscribeToExpenseMutations } from '../services/api/expenses';
import type { DashboardHomeExtras, DashboardSummary } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export function useDashboard(month: number, year: number) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [extras, setExtras] = useState<DashboardHomeExtras | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestVersion, setRequestVersion] = useState(0);

  const refresh = useCallback(() => {
    setRequestVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    const unsubscribeExpenses = subscribeToExpenseMutations(refresh);
    const unsubscribeAllowances = subscribeToAllowanceMutations(refresh);
    return () => {
      unsubscribeExpenses();
      unsubscribeAllowances();
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    void Promise.all([getDashboardSummary(month, year), getDashboardHomeExtras(month, year)])
      .then(([nextSummary, nextExtras]) => {
        if (!active) return;
        setSummary(nextSummary);
        setExtras(nextExtras);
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

  return { summary, extras, loading, error, refresh };
}
