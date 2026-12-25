"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useLatestRequest() {
  const sequence = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => { sequence.current += 1; }, []);

  const run = useCallback(async <T,>(
    request: () => Promise<T>,
    accept: (result: T) => void,
  ) => {
    const current = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await request();
      if (current === sequence.current) accept(result);
    } catch {
      if (current === sequence.current) setError("Could not load this list. Please try again.");
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, []);
  return { run, loading, error };
}
