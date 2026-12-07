import { router } from 'expo-router';

import { AppText, Button, Screen } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export default function NotFoundScreen() {
  const { spacing } = useTheme();
  return (
    <Screen scroll={false} contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <AppText variant="title" align="center">
        Page not found
      </AppText>
      <Button label="Go to dashboard" onPress={() => router.replace('/')} />
    </Screen>
  );
}
