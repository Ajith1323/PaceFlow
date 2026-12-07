import type { SegmentKind } from '@/engines/interval/timeline';
import type { ColorTokens } from '@/theme/tokens';

/** One color per segment kind, used consistently in the editor, list and session. */
export const SEGMENT_COLOR: Record<SegmentKind, keyof ColorTokens> = {
  warmup: 'cycling',
  work: 'intervals',
  rest: 'success',
  cooldown: 'cycling',
};

export const SEGMENT_TITLE: Record<SegmentKind, string> = {
  warmup: 'Warm-up',
  work: 'Work',
  rest: 'Recovery',
  cooldown: 'Cool-down',
};
