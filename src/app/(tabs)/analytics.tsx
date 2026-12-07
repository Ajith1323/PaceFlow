import { AppText, Card, EmptyState, Screen } from '@/components/ui';

/** Placeholder until Phase 7 (analytics, charts and personal records). */
export default function AnalyticsScreen() {
  return (
    <Screen>
      <AppText variant="title">Analytics</AppText>
      <Card>
        <EmptyState
          icon="stats-chart-outline"
          title="Insights are on the way"
          message="Daily, weekly and monthly trends, pace analysis and personal records arrive in Phase 7. They are calculated on your device."
        />
      </Card>
    </Screen>
  );
}
