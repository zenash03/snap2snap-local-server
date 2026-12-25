import { useEffect, useRef, useState } from "react";
import { adminApiFetch } from "@/lib/admin-api";
import { reportApiError } from "@/lib/api";

type UseAdminPagedListLoadOptions<T> = {
  debouncedQuery: string;
  page: number;
  setPage: (page: number) => void;
  buildPath: (page: number) => string;
  deps: readonly unknown[];
  onSuccess: (data: T) => void;
  errorMessage: string;
};

export function useAdminPagedListLoad<T>({
  debouncedQuery,
  page,
  setPage,
  buildPath,
  deps,
  onSuccess,
  errorMessage,
}: UseAdminPagedListLoadOptions<T>) {
  const [loading, setLoading] = useState(true);
  const prevQueryRef = useRef(debouncedQuery);
  const onSuccessRef = useRef(onSuccess);
  // Keep the latest callback without re-running the load.
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (prevQueryRef.current !== debouncedQuery) {
      prevQueryRef.current = debouncedQuery;
      if (page !== 0) {
        setPage(0);
        return;
      }
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const result = await adminApiFetch<T>(buildPath(page));
        if (!cancelled) {
          onSuccessRef.current(result);
        }
      } catch (err) {
        if (!cancelled) {
          reportApiError(err, errorMessage);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- extra filter deps are intentional
  }, [debouncedQuery, page, setPage, ...deps]);

  return loading;
}

export function useAdminDetailLoad<T>({
  path,
  deps,
  onSuccess,
  errorMessage,
  enabled = true,
  onError,
}: {
  path: string;
  deps: readonly unknown[];
  onSuccess: (data: T) => void;
  errorMessage: string;
  enabled?: boolean;
  onError?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  // Keep the latest callbacks without re-running the load.
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    if (!enabled || !path) return;

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const result = await adminApiFetch<T>(path);
        if (!cancelled) {
          onSuccessRef.current(result);
        }
      } catch (err) {
        if (!cancelled) {
          reportApiError(err, errorMessage);
          onErrorRef.current?.();
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, path, ...deps]);

  return enabled && path ? loading : false;
}
