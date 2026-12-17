import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getCategories } from '../services/api/categories';
import type { ExpenseCategory } from '../services/api/types';
import { friendlyError } from '../utils/friendlyError';

export function useCategories() {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCategories(await getCategories());
    } catch (loadError) {
      setError(friendlyError(loadError, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { categories, loading, error, refresh };
}
