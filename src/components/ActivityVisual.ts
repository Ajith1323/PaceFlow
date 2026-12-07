import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { ActivityType } from '@/domain/models/activity';
import type { ColorTokens } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icon + accent color for each activity type, used consistently across screens. */
export const ACTIVITY_VISUALS: Record<ActivityType, { icon: IconName; color: keyof ColorTokens }> = {
  outdoor_run: { icon: 'walk', color: 'primary' },
  indoor_run: { icon: 'fitness', color: 'primary' },
  walk: { icon: 'footsteps', color: 'success' },
  skipping: { icon: 'pulse', color: 'skipping' },
  cycling: { icon: 'bicycle', color: 'cycling' },
  cardio: { icon: 'heart', color: 'danger' },
  custom: { icon: 'barbell', color: 'intervals' },
};
