import { formatDuration } from '@/domain/calculations/format';
import type { WorkoutTemplate } from '@/domain/models/workoutTemplate';

/** "2:00 Run / 1:00 Walk × 8" */
export function describeStructure(t: Pick<WorkoutTemplate, 'workSec' | 'restSec' | 'exerciseName' | 'restName' | 'rounds'>): string {
  const work = `${formatDuration(t.workSec)} ${t.exerciseName}`;
  const rest = t.restSec > 0 ? ` / ${formatDuration(t.restSec)} ${t.restName}` : '';
  return `${work}${rest} × ${t.rounds}`;
}
