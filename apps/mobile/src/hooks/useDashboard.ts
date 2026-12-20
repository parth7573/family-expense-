import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDashboardSummary, getMonthlyTrend } from '../services/api/dashboard';
import { subscribeToExpenseMutations } from '../services/api/expenses';
import type { DashboardSummary, MonthlyTrendPoint } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export function useDashboard(month: number, year: number) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestVersion, setRequestVersion] = useState(0);

  const refresh = useCallback(() => {
    setRequestVersion((version) => version + 1);
  }, []);

  useEffect(() => subscribeToExpenseMutations(refresh), [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    void Promise.all([getDashboardSummary(month, year), getMonthlyTrend()])
      .then(([nextSummary, nextTrend]) => {
        if (!active) return;
        setSummary(nextSummary);
        setMonthlyTrend(nextTrend);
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

  return { summary, monthlyTrend, loading, error, refresh };
}
