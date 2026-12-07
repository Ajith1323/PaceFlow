import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/data/storage/kvStorage';
import {
  PRESET_DEFAULTS,
  PRESET_KEYS,
  sanitizeTemplate,
  workoutTemplateSchema,
  type PresetKey,
  type WorkoutTemplate,
} from '@/domain/models/workoutTemplate';
import { createId } from '@/lib/id';

type SaveResult = { ok: true; template: WorkoutTemplate } | { ok: false; errors: string[] };

type TemplateState = {
  /** Presets first (in fixed order), then custom workouts by most recently edited. */
  templates: WorkoutTemplate[];
  save: (template: WorkoutTemplate) => SaveResult;
  duplicate: (id: string) => WorkoutTemplate | undefined;
  /** Deletes a custom workout. Presets can only be reset, not deleted. */
  remove: (id: string) => void;
  resetPreset: (key: PresetKey) => void;
};

export const TEMPLATE_STORAGE_KEY = 'paceflow.workoutTemplates';

function ordered(list: WorkoutTemplate[]): WorkoutTemplate[] {
  const presets = PRESET_KEYS.map((k) => list.find((t) => t.presetKey === k) ?? PRESET_DEFAULTS[k]);
  const custom = list.filter((t) => !t.presetKey).sort((a, b) => b.updatedAt - a.updatedAt);
  return [...presets, ...custom];
}

/** Restores stored templates: invalid entries are repaired or dropped, missing presets re-added. */
export function restoreTemplates(stored: unknown): WorkoutTemplate[] {
  const list = Array.isArray(stored) ? stored : [];
  const seen = new Set<string>();
  const valid: WorkoutTemplate[] = [];
  for (const item of list) {
    const t = sanitizeTemplate(item);
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      valid.push(t);
    }
  }
  return ordered(valid);
}

/**
 * Interval workout templates, persisted on-device. Moves to the SQLite
 * `workout_templates` / `workout_intervals` tables in Phase 6.
 */
export const useTemplateStore = create<TemplateState>()(
  persist(
    (set, get) => ({
      templates: ordered([]),

      save: (template) => {
        const parsed = workoutTemplateSchema.safeParse({ ...template, updatedAt: Date.now() });
        if (!parsed.success) {
          return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
        }
        const others = get().templates.filter((t) => t.id !== parsed.data.id);
        set({ templates: ordered([...others, parsed.data]) });
        return { ok: true, template: parsed.data };
      },

      duplicate: (id) => {
        const source = get().templates.find((t) => t.id === id);
        if (!source) return undefined;
        const copy: WorkoutTemplate = {
          ...source,
          id: createId('tpl_'),
          presetKey: undefined,
          name: `${source.name} copy`.slice(0, 40),
          updatedAt: Date.now(),
        };
        set({ templates: ordered([...get().templates, copy]) });
        return copy;
      },

      remove: (id) => {
        set({ templates: ordered(get().templates.filter((t) => t.id !== id || t.presetKey)) });
      },

      resetPreset: (key) => {
        const others = get().templates.filter((t) => t.presetKey !== key);
        set({ templates: ordered([...others, PRESET_DEFAULTS[key]]) });
      },
    }),
    {
      name: TEMPLATE_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ templates: s.templates }),
      merge: (persisted, current) => ({
        ...current,
        templates: restoreTemplates((persisted as { templates?: unknown } | undefined)?.templates),
      }),
    },
  ),
);

/** True when a preset differs from its built-in defaults. */
export function isPresetModified(t: WorkoutTemplate): boolean {
  if (!t.presetKey) return false;
  const d = PRESET_DEFAULTS[t.presetKey];
  const keys: (keyof WorkoutTemplate)[] = [
    'name',
    'exerciseName',
    'restName',
    'workSec',
    'restSec',
    'rounds',
    'warmupSec',
    'cooldownSec',
    'intensity',
    'voice',
    'vibration',
    'activityType',
  ];
  return keys.some((k) => t[k] !== d[k]);
}
