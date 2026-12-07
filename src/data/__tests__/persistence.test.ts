/**
 * Verifies that profile and settings survive an app restart and that corrupted
 * stored data can never crash the app or leak invalid values into the UI.
 */
const mockDisk = new Map<string, string>();

jest.mock('@/data/storage/kvStorage', () => ({
  kvStorage: {
    getItem: (k: string) => mockDisk.get(k) ?? null,
    setItem: (k: string, v: string) => void mockDisk.set(k, v),
    removeItem: (k: string) => void mockDisk.delete(k),
  },
}));

/** Loads fresh store modules, as happens on a cold app start. */
function coldStart() {
  let stores!: {
    settings: typeof import('@/data/stores/settingsStore');
    profile: typeof import('@/data/stores/profileStore');
  };
  jest.isolateModules(() => {
    stores = {
      settings: require('@/data/stores/settingsStore'),
      profile: require('@/data/stores/profileStore'),
    };
  });
  return {
    settings: stores.settings.useSettingsStore,
    profile: stores.profile.useProfileStore,
    keys: { settings: stores.settings.SETTINGS_STORAGE_KEY, profile: stores.profile.PROFILE_STORAGE_KEY },
  };
}

beforeEach(() => mockDisk.clear());

describe('persisted stores', () => {
  it('start with defaults on first launch', () => {
    const app = coldStart();
    expect(app.settings.getState().settings.theme).toBe('system');
    expect(app.profile.getState().profile.displayName).toBe('Athlete');
  });

  it('restore settings and profile after a restart', () => {
    const first = coldStart();
    first.settings.getState().update({ theme: 'dark', units: 'imperial', weeklyWorkoutTarget: 5 });
    expect(first.profile.getState().save({ displayName: 'Ana', weightKg: 61 })).toEqual({ ok: true });

    const second = coldStart();
    expect(second.settings.getState().settings).toMatchObject({ theme: 'dark', units: 'imperial', weeklyWorkoutTarget: 5 });
    expect(second.profile.getState().profile).toEqual({ displayName: 'Ana', weightKg: 61 });
  });

  it('rejects invalid updates without corrupting state', () => {
    const app = coldStart();
    app.settings.getState().update({ weeklyWorkoutTarget: 0 });
    expect(app.settings.getState().settings.weeklyWorkoutTarget).toBe(4);

    const r = app.profile.getState().save({ displayName: '', weightKg: 1 });
    expect(r.ok).toBe(false);
    expect(app.profile.getState().profile.displayName).toBe('Athlete');
  });

  it('recovers from corrupted or tampered storage', () => {
    const { keys } = coldStart();
    mockDisk.set(keys.settings, JSON.stringify({ state: { settings: { theme: 'neon', units: 'imperial' } }, version: 1 }));
    mockDisk.set(keys.profile, '{not json');

    const app = coldStart();
    expect(app.settings.getState().settings.theme).toBe('system');
    expect(app.settings.getState().settings.units).toBe('imperial');
    expect(app.profile.getState().profile.displayName).toBe('Athlete');
  });

  it('reset returns to defaults and persists', () => {
    const first = coldStart();
    first.settings.getState().update({ theme: 'light' });
    first.settings.getState().reset();
    expect(coldStart().settings.getState().settings.theme).toBe('system');
  });
});
