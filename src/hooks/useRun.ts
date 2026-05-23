"use client";

import { useState, useEffect } from "react";
import type { Run } from "@/types/run";

export function useRun(runId: string | null) {
  const [run, setRun] = useState<Run | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!runId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let unsubscribe: (() => void) | undefined;

    import("@/lib/runs").then(({ subscribeToRun }) => {
      unsubscribe = subscribeToRun(runId, (data) => {
        setRun(data);
        setLoading(false);
      });
    });

    return () => unsubscribe?.();
  }, [runId]);

  return { run, loading };
}
