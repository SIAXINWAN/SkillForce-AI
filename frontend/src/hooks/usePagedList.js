import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import client from '../api/client';
import { parseApiError } from '../utils/apiError';

export function pagedListQueryOptions(url, filters = {}, page = 1) {
  return {
    queryKey: [url, filters, page],
    queryFn: async () => {
      const res = await client.get(url, { params: { ...filters, page } });
      return res.data.data;
    },
    staleTime: 1000 * 60 * 3,
  };
}

export default function usePagedList(url, initialFilters = {}, options = {}) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    ...pagedListQueryOptions(url, filters, page),
    placeholderData: (prev) => prev,
    ...options,
  });

  const updateFilters = (patch) => {
    setPage(1);
    setFilters((f) => ({ ...f, ...patch }));
  };

  const changePage = (p) => {
    setPage(p);
  };

  return {
    items: data?.items || [],
    pagination: data?.pagination || null,
    responseData: data || null,
    filters,
    loading: isLoading, // Only true on very first load when no cached data exists!
    isFetching,
    error: error ? parseApiError(error).message : '',
    reload: refetch,
    updateFilters,
    changePage,
  };
}
