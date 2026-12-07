/**
 * Interval workout persistence: templates (editable presets, custom workouts) and
 * the in-progress session, which must survive an app restart mid-workout.
 */
const mockDisk = new Map<string, string>();

jest.mock('@/data/storage/kvStorage', () => ({
  kvStorage: {
    getItem: (k: string) => mockDisk.get(k) ?? null,
    setItem: (k: string, v: string) => void mockDisk.set(k, v),
    removeItem: (k: string) => void mockDisk.delete(k),
  },
}));

import { PRESET_DEFAULTS, PRESET_KEYS } from '@/domain/models/workoutTemplate';
import { snapshot } from '@/engines/interval/engine';

type Stores = {
  templates: typeof import('@/data/stores/templateStore');
  session: typeof import('@/data/stores/intervalSessionStore');
};

function coldStart(): Stores {
  let s!: Stores;
  jest.isolateModules(() => {
    s = { templates: require('@/data/stores/templateStore'), session: require('@/data/stores/intervalSessionStore') };
  });
  return s;
}

beforeEach(() => mockDisk.clear());

describe('template store', () => {
  it('starts with the four presets in order', () => {
    const { templates } = coldStart();
    expect(templates.useTemplateStore.getState().templates.map((t) => t.presetKey)).toEqual([...PRESET_KEYS]);
  });

  it('lets presets be edited, persists the edit, and resets to defaults', () => {
    const first = coldStart().templates;
    const easy = first.useTemplateStore.getState().templates.find((t) => t.presetKey === 'easy')!;
    expect(first.useTemplateStore.getState().save({ ...easy, rounds: 10, workSec: 90 }).ok).toBe(true);

    const second = coldStart().templates;
    const edited = second.useTemplateStore.getState().templates.find((t) => t.presetKey === 'easy')!;
    expect(edited).toMatchObject({ rounds: 10, workSec: 90 });
    expect(second.isPresetModified(edited)).toBe(true);

    second.useTemplateStore.getState().resetPreset('easy');
    const reset = coldStart().templates.useTemplateStore.getState().templates.find((t) => t.presetKey === 'easy')!;
    expect(reset).toEqual(PRESET_DEFAULTS.easy);
  });

  it('creates, duplicates and deletes custom workouts; presets cannot be deleted', () => {
    const { templates } = coldStart();
    const store = templates.useTemplateStore;
    const easy = store.getState().templates.find((t) => t.presetKey === 'easy')!;
    const copy = store.getState().duplicate(easy.id)!;
    expect(copy.presetKey).toBeUndefined();
    expect(copy.name).toBe('Easy copy');
    expect(store.getState().templates).toHaveLength(5);

    store.getState().remove(easy.id); // preset: ignored
    store.getState().remove(copy.id);
    expect(store.getState().templates).toHaveLength(4);
  });

  it('rejects invalid templates', () => {
    const { templates } = coldStart();
    const base = PRESET_DEFAULTS.beginner;
    const r = templates.useTemplateStore.getState().save({ ...base, workSec: 0, name: '' });
    expect(r.ok).toBe(false);
  });

  it('repairs corrupted storage and restores missing presets', () => {
    const { templates } = coldStart();
    mockDisk.set(
      templates.TEMPLATE_STORAGE_KEY,
      JSON.stringify({
        state: {
          templates: [
            { id: 'x', name: 'Custom', workSec: -5, rounds: 3 },
            { name: 'no id' },
            { id: 'preset-easy', presetKey: 'easy', rounds: 999 },
          ],
        },
        version: 1,
      }),
    );
    const list = coldStart().templates.useTemplateStore.getState().templates;
    expect(list.map((t) => t.presetKey ?? t.id)).toEqual([...PRESET_KEYS, 'x']);
    expect(list.find((t) => t.id === 'x')).toMatchObject({ name: 'Custom', rounds: 3, workSec: 60 });
    expect(list.find((t) => t.presetKey === 'easy')!.rounds).toBe(PRESET_DEFAULTS.easy.rounds);
  });
});

describe('interval session store', () => {
  const T0 = 1_800_000_000_000;

  it('survives an app restart mid-workout with exact timing', () => {
    const first = coldStart().session.useIntervalSessionStore;
    first.getState().begin(PRESET_DEFAULTS.easy, T0, 0);
    first.getState().pause(T0 + 90_000);

    const restored = coldStart().session.useIntervalSessionStore.getState().session!;
    expect(restored.template.name).toBe('Easy');
    const snap = snapshot(restored.engine, restored.timeline, T0 + 999_999);
    expect(snap.phase).toBe('paused');
    expect(snap.elapsedMs).toBe(90_000);
  });

  it('keeps running while the app is closed', () => {
    coldStart().session.useIntervalSessionStore.getState().begin(PRESET_DEFAULTS.easy, T0, 0);
    const restored = coldStart().session.useIntervalSessionStore.getState().session!;
    // Reopened 6 minutes later: 5 min warm-up done, 1 min into round 1.
    const snap = snapshot(restored.engine, restored.timeline, T0 + 6 * 60_000);
    expect(snap.segment).toMatchObject({ kind: 'work', round: 1 });
  });

  it('drops a corrupted session instead of crashing', () => {
    const { session } = coldStart();
    mockDisk.set(
      session.SESSION_STORAGE_KEY,
      JSON.stringify({ state: { session: { id: 's', template: PRESET_DEFAULTS.easy, engine: { status: 'running', skipped: 'oops' } } }, version: 1 }),
    );
    expect(coldStart().session.useIntervalSessionStore.getState().session).toBeNull();
  });

  it('rebuilds the timeline from the template, ignoring stored offsets', () => {
    const { session } = coldStart();
    expect(
      session.restoreSession({
        id: 's',
        template: PRESET_DEFAULTS.easy,
        timeline: { totalMs: 1, segments: [] },
        engine: { status: 'ready', accumulatedMs: 0, skipped: [] },
      })?.timeline.totalMs,
    ).toBe(34 * 60_000);
  });

  it('clear removes the session', () => {
    const store = coldStart().session.useIntervalSessionStore;
    store.getState().begin(PRESET_DEFAULTS.beginner, T0, 3000);
    store.getState().clear();
    expect(coldStart().session.useIntervalSessionStore.getState().session).toBeNull();
  });
});
