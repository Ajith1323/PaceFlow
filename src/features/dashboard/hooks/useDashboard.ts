import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useActivityStore } from '@/data/stores/activityStore';
import { buildDashboardSummary } from '@/domain/calculations/stats';

/**
 * Dashboard view-model: derives every figure from stored activities.
 * `now` refreshes whenever the screen gains focus, so "today" rolls over correctly.
 */
export function useDashboard() {
  const activities = useActivityStore((s) => s.activities);
  const status = useActivityStore((s) => s.status);
  const error = useActivityStore((s) => s.error);
  const load = useActivityStore((s) => s.load);
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
    }, []),
  );

  const summary = useMemo(() => buildDashboardSummary(activities, now), [activities, now]);

  const refresh = useCallback(async () => {
    setNow(Date.now());
    await load();
  }, [load]);

  return {
    summary,
    now,
    // Only the first load blocks the UI; pull-to-refresh keeps existing content visible.
    isLoading: status === 'idle' || (status === 'loading' && activities.length === 0),
    isRefreshing: status === 'loading' && activities.length > 0,
    isEmpty: status === 'ready' && activities.length === 0,
    error,
    refresh,
  };
}
