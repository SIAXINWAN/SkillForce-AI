import { useCallback, useEffect, useState } from 'react';
import client from '../api/client';
import { parseApiError } from '../utils/apiError';

export default function usePagedList(url, initialFilters = {}) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await client.get(url, { params: { ...filters, page } });
      setItems(res.data.data.items);
      setPagination(res.data.data.pagination);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [url, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Event handlers set loading first, so the effect never sets state synchronously
  const updateFilters = (patch) => {
    setLoading(true);
    setPage(1);
    setFilters((f) => ({ ...f, ...patch }));
  };

  const changePage = (p) => {
    setLoading(true);
    setPage(p);
  };

  return { items, pagination, filters, loading, error, reload: load, updateFilters, changePage };
}