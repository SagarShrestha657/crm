import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/errors';

export const CURSOR_PAGE_SIZE = 25;

export interface CursorPageResponse<T, TExtra = undefined> {
  items: T[];
  pagination: {
    limit: number;
    total?: number;
    hasMore?: boolean;
    nextCursor?: string | null;
  };
  extra?: TExtra;
}

interface CacheState<T, TExtra> {
  pages: Record<number, T[]>;
  cursors: Record<number, string | null>;
  hasMoreByPage: Record<number, boolean>;
  total: number | null;
  extra: TExtra | null;
  currentPage: number;
}

function emptyCache<T, TExtra>(): CacheState<T, TExtra> {
  return {
    pages: {},
    cursors: {},
    hasMoreByPage: {},
    total: null,
    extra: null,
    currentPage: 1,
  };
}

/**
 * Reusable keyset cursor pagination hook with browser in-memory page cache.
 * - Page 1 fetches without a cursor and records total count + nextCursor.
 * - Clicking a new next page fetches ONLY the next batch via cursor.
 * - Clicking any previously loaded page (e.g. back to Page 1) serves instantly from memory with 0 network calls.
 * - Changing filterKey or calling refresh() clears the cache and reloads Page 1.
 */
export function useCursorPagination<T, TExtra = undefined>(
  filterKey: string,
  fetcher: (args: { cursor?: string; limit: number }) => Promise<CursorPageResponse<T, TExtra>>,
  pageSize = CURSOR_PAGE_SIZE,
  enabled = true
) {
  const [cache, setCache] = useState<CacheState<T, TExtra>>(() => emptyCache<T, TExtra>());
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const activeFilterRef = useRef(filterKey);
  const requestSeqRef = useRef(0);
  const cacheRef = useRef(cache);
  cacheRef.current = cache;

  const fetchPage1 = useCallback(
    async (expectedFilterKey: string) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const res = await fetcherRef.current({ cursor: undefined, limit: pageSize });
        if (seq !== requestSeqRef.current || expectedFilterKey !== activeFilterRef.current) return;
        const nextCursor = res.pagination.nextCursor ?? null;
        const hasMore = Boolean(res.pagination.hasMore ?? nextCursor);
        const nextState: CacheState<T, TExtra> = {
          pages: { 1: res.items },
          cursors: { 1: nextCursor },
          hasMoreByPage: { 1: hasMore },
          total: typeof res.pagination.total === 'number' ? res.pagination.total : null,
          extra: res.extra !== undefined ? res.extra : null,
          currentPage: 1,
        };
        cacheRef.current = nextState;
        setCache(nextState);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(getErrorMessage(err));
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [pageSize]
  );

  useEffect(() => {
    activeFilterRef.current = filterKey;
    if (!enabled) {
      setLoading(false);
      return;
    }
    const cleared = emptyCache<T, TExtra>();
    cacheRef.current = cleared;
    setCache(cleared);
    fetchPage1(filterKey);
  }, [filterKey, enabled, fetchPage1]);

  const goToPage = useCallback(
    async (targetPage: number) => {
      if (targetPage < 1) return;
      const current = cacheRef.current;

      // Instant hit from in-memory browser cache (zero network call!)
      if (current.pages[targetPage]) {
        const updated = { ...current, currentPage: targetPage };
        cacheRef.current = updated;
        setCache(updated);
        return;
      }

      // Only fetch sequentially using the cursor of the previous loaded page
      const loadedPages = Object.keys(current.pages).map(Number);
      const maxLoaded = loadedPages.length > 0 ? Math.max(...loadedPages) : 0;
      if (targetPage !== maxLoaded + 1) return;

      const prevCursor = current.cursors[maxLoaded];
      const prevHasMore = current.hasMoreByPage[maxLoaded];
      if (!prevHasMore || !prevCursor) return;

      const seq = ++requestSeqRef.current;
      const expectedFilter = activeFilterRef.current;
      setLoading(true);
      setError(null);
      try {
        const res = await fetcherRef.current({ cursor: prevCursor, limit: pageSize });
        if (seq !== requestSeqRef.current || expectedFilter !== activeFilterRef.current) return;
        const nextCursor = res.pagination.nextCursor ?? null;
        const hasMore = Boolean(res.pagination.hasMore ?? nextCursor);
        const updated: CacheState<T, TExtra> = {
          pages: { ...cacheRef.current.pages, [targetPage]: res.items },
          cursors: { ...cacheRef.current.cursors, [targetPage]: nextCursor },
          hasMoreByPage: { ...cacheRef.current.hasMoreByPage, [targetPage]: hasMore },
          total: cacheRef.current.total,
          extra: cacheRef.current.extra,
          currentPage: targetPage,
        };
        cacheRef.current = updated;
        setCache(updated);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(getErrorMessage(err));
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [pageSize]
  );

  const refresh = useCallback(async () => {
    const cleared = emptyCache<T, TExtra>();
    cacheRef.current = cleared;
    setCache(cleared);
    await fetchPage1(activeFilterRef.current);
  }, [fetchPage1]);

  const items = cache.pages[cache.currentPage] ?? [];
  const loadedPages = Object.keys(cache.pages)
    .map(Number)
    .sort((a, b) => a - b);
  const maxLoadedPage = loadedPages.length > 0 ? loadedPages[loadedPages.length - 1] : 1;
  const hasMoreAfterMax = Boolean(cache.hasMoreByPage[maxLoadedPage]);
  const hasNext = Boolean(cache.pages[cache.currentPage + 1]) || (cache.currentPage === maxLoadedPage && hasMoreAfterMax);
  const hasPrev = cache.currentPage > 1;
  const hasLoaded = loadedPages.length > 0;

  return {
    items,
    currentPage: cache.currentPage,
    loadedPages,
    maxLoadedPage,
    hasMoreAfterMax,
    hasNext,
    hasPrev,
    hasLoaded,
    total: cache.total,
    extra: cache.extra,
    pageSize,
    loading,
    error,
    goToPage,
    refresh,
  };
}
