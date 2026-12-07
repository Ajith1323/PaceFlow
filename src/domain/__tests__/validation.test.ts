import { InMemoryActivityRepository } from '@/data/repositories/InMemoryActivityRepository';

import { activitySchema, type Activity } from '../models/activity';
import { profileSchema } from '../models/profile';

const valid: Activity = {
  id: 'x1',
  type: 'skipping',
  startedAt: 1_000,
  endedAt: 901_000,
  durationSec: 900,
  caloriesKcal: 190,
  jumpCount: 1500,
};

describe('activitySchema', () => {
  it('accepts a valid activity', () => {
    expect(activitySchema.safeParse(valid).success).toBe(true);
  });

  it('rejects an end before the start', () => {
    expect(activitySchema.safeParse({ ...valid, endedAt: 0 }).success).toBe(false);
  });

  it('rejects negative distance and unknown types', () => {
    expect(activitySchema.safeParse({ ...valid, distanceM: -1 }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, type: 'swimming' }).success).toBe(false);
  });
});

describe('profileSchema', () => {
  it('requires only a display name', () => {
    expect(profileSchema.safeParse({ displayName: 'Sam' }).success).toBe(true);
  });

  it('rejects implausible body measurements', () => {
    expect(profileSchema.safeParse({ displayName: 'Sam', weightKg: 5 }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: 'Sam', heightCm: 400 }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: '   ' }).success).toBe(false);
  });
});

describe('InMemoryActivityRepository', () => {
  it('saves, filters, sorts and deletes', async () => {
    const repo = new InMemoryActivityRepository();
    await repo.save(valid);
    await repo.save({ ...valid, id: 'x2', type: 'outdoor_run', startedAt: 5_000, endedAt: 6_000 });

    expect((await repo.list()).map((a) => a.id)).toEqual(['x2', 'x1']);
    expect((await repo.list({ types: ['skipping'] })).map((a) => a.id)).toEqual(['x1']);
    expect((await repo.list({ from: 2_000 })).map((a) => a.id)).toEqual(['x2']);

    await repo.remove('x2');
    expect(await repo.get('x2')).toBeUndefined();
    await repo.removeAll();
    expect(await repo.list()).toEqual([]);
  });

  it('refuses invalid data at the boundary', async () => {
    const repo = new InMemoryActivityRepository();
    await expect(repo.save({ ...valid, durationSec: -5 })).rejects.toThrow();
  });
});
