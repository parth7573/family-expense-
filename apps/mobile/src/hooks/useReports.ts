import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { subscribeToBudgetMutations } from '../services/api/budgets';
import { subscribeToExpenseMutations } from '../services/api/expenses';
import { getMonthlyReport, getYearlyReport } from '../services/api/reports';
import type { MonthlyReport, YearlyReport } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export type ReportMode = 'monthly' | 'yearly';

export function useReports(
  month: number,
  year: number,
  mode: ReportMode,
  includePreviousMonthDailyTotals = false,
) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [monthly, setMonthly] = useState<MonthlyReport | null>(null);
  const [previousMonthDailyTotals, setPreviousMonthDailyTotals] = useState<
    MonthlyReport['dailyTotals']
  >([]);
  const [yearly, setYearly] = useState<YearlyReport | null>(null);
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
    const previousMonth = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
    const load =
      mode === 'monthly'
        ? Promise.all([
            getMonthlyReport(month, year),
            includePreviousMonthDailyTotals
              ? getMonthlyReport(previousMonth.month, previousMonth.year)
              : Promise.resolve(null),
          ]).then(([result, previous]) => {
            if (active) {
              setMonthly(result);
              setPreviousMonthDailyTotals(previous?.dailyTotals ?? []);
            }
          })
        : getYearlyReport(year).then((result) => {
            if (active) {
              setYearly(result);
              setPreviousMonthDailyTotals([]);
            }
          });
    void load
      .catch((loadError: unknown) => {
        if (active) setError(friendlyError(loadError, translateRef.current));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [includePreviousMonthDailyTotals, mode, month, requestVersion, year]);

  return { monthly, previousMonthDailyTotals, yearly, loading, error, refresh };
}
