# PaceFlow architecture

PaceFlow is a local-first fitness app. Everything (GPS tracking, interval timers, history and
analytics) works offline on the device. Cloud sync through Supabase is optional and off by default.

## 1. Layers

```
┌──────────────────────────────────────────────────────────────┐
│  Routes (src/app)            Expo Router screens, thin       │
├──────────────────────────────────────────────────────────────┤
│  Features (src/features)     screen-level components + hooks │
│  Components (src/components) design-system UI, charts, nav   │
├──────────────────────────────────────────────────────────────┤
│  Stores (src/data/stores)    Zustand read models / UI state  │
├──────────────────────────────────────────────────────────────┤
│  Engines (src/engines)       interval engine, GPS tracker    │
│  Domain (src/domain)         models (Zod), pure calculations │
├──────────────────────────────────────────────────────────────┤
│  Repositories (src/data/repositories)  interfaces + impls    │
│     InMemory (Phase 1) → SQLite (Phase 6) → +Supabase sync (9)│
└──────────────────────────────────────────────────────────────┘
```

Rules:

- **Routes stay thin.** A file in `src/app` composes feature components and calls hooks.
- **Domain is pure TypeScript.** No React, Expo or I/O, so it is fully unit-testable.
- **Screens never touch storage.** They read stores, and stores call repository interfaces. Changing
  the storage backend means editing `src/data/repositories/index.ts` only.
- **Validate at boundaries.** Zod schemas guard profile input, repository writes and env config.
- **GPS and timing are independent engines.** The interval engine and the GPS tracker don't know
  about each other. A workout session subscribes to both, so you can run intervals while recording
  a route.

## 2. Folder structure

```
src/
  app/                      Expo Router routes
    _layout.tsx             root: providers, root stack, initial data load
    (tabs)/_layout.tsx      bottom tabs with custom TabBar
    (tabs)/index.tsx        Home dashboard
    (tabs)/activities.tsx   Activity history
    (tabs)/start.tsx        Start Workout hub (centre tab)
    (tabs)/analytics.tsx    Analytics
    (tabs)/profile.tsx      Profile & settings
    workout/[mode].tsx      full-screen workout session (modal)
    profile/edit.tsx        profile editor (Zod-validated, metric/imperial)
    settings.tsx            all settings: appearance, workout, GPS, audio, notifications, data
    intervals/index.tsx     interval workouts: custom + editable presets
    intervals/edit.tsx      workout editor
    intervals/session.tsx   live interval session (full-screen modal) and summary
    run/index.tsx           GPS activity setup: permission explainer, map, type, intervals
    run/session.tsx         live GPS activity (full-screen) and summary with route + splits
    +not-found.tsx
  components/
    ui/                     AppText, Button, Card, Screen, StatTile, EmptyState, SectionHeader
    charts/                 WeeklyBarChart (react-native-svg)
    navigation/             TabBar
  features/
    dashboard/              dashboard cards + useDashboard view-model
    workout/                workout mode catalogue
  domain/
    models/                 Activity, Profile, Settings (Zod schemas + types)
    calculations/           geo (Haversine), calories (MET), format, stats, units
    forms/                  profile form parsing and unit conversion
    export/                 JSON backup and CSV builders
    __tests__/              unit tests
  data/
    repositories/           ActivityRepository interface + implementations
    storage/                synchronous key-value storage (SQLite kv-store; localStorage on web)
    stores/                 Zustand stores (activities, profile, settings)
  engines/interval/         pure interval engine: timeline, timestamp state machine, cues,
                            announcements, background alert plan, workout summary
  engines/gps/              pure GPS engine: fix filtering, distance, moving time, pace,
                            splits, signal status, stopwatch, run summary
  features/intervals/       IntervalController (app-wide cues), useIntervalSession, UI pieces
  features/run/             RunController (tracking + voice), useRunSession, RouteMap
                            (react-native-maps; SVG on web), GPS pill, banners
  services/location/        permissions, background location task, tracker (bg/fg)
  services/dataExport.ts    JSON/CSV export via the system share sheet
  services/coach.ts         voice (expo-speech) and vibration cues
  services/backgroundAlerts.ts  local notifications for interval changes while locked
  config/env.ts             typed, optional EXPO_PUBLIC_* config
  lib/                      ids, dev-only sample data
  theme/                    tokens + ThemeProvider (light/dark/system)
```

Planned additions:
`src/data/db` (SQLite schema and migrations, Phase 6), `src/data/sync` (Phase 9).

## 3. Navigation

```
Root Stack
├── (tabs)  Bottom tabs
│   ├── Home         index
│   ├── Activities   activities
│   ├── Start ●      start         raised centre button
│   ├── Analytics    analytics
│   └── Profile      profile
├── workout/[mode]   full-screen modal: run | intervals | skipping | walk | cycling | indoor_run | cardio
├── intervals        workout list → edit → session (full-screen, no swipe-dismiss)
├── run              GPS setup → session (full-screen; run/walk/ride, optional intervals)
├── profile/edit     profile editor
├── settings         settings
└── +not-found
```

Later phases add stack routes such as `activity/[id]`, `intervals/editor`, `goals/*` and
`settings/*`. Workout sessions are full-screen modals so the tab bar can't be hit by accident
mid-run.

## 4. Dependencies

| Purpose | Package | Phase |
|---|---|---|
| Framework | expo (SDK 58), react-native 0.88, TypeScript | 1 |
| Routing | expo-router (+ screens, safe-area-context, linking, constants) | 1 |
| Icons | @expo/vector-icons (Ionicons) | 1 |
| Charts | react-native-svg (small custom charts, no paid or heavy chart lib) | 1 |
| State | zustand | 1 |
| Validation | zod | 1 |
| Haptics | expo-haptics | 1 (used from 3) |
| Local DB | expo-sqlite | 1 (used from 6) |
| Voice | expo-speech | 3 |
| Screen awake | expo-keep-awake | 3 |
| GPS | expo-location + expo-task-manager (background) | 4 |
| Maps | react-native-maps (Apple / Google / OpenStreetMap) | 4 |
| Notifications | expo-notifications (interval alerts now; reminders in 8) | 3 |
| Export / backup | expo-file-system, expo-sharing | 2 |
| Cloud sync | @supabase/supabase-js | 9 |
| Tests | jest, jest-expo | 1 |

Styling uses a typed design system (`src/theme/tokens.ts` + `useTheme`) instead of NativeWind.
That means no Tailwind/Babel config layer on a brand-new SDK, theme-aware colors come for free,
and every component reads the same tokens.

Versions come from `node_modules/expo/bundledNativeModules.json`, so they match the SDK. Prefer
`npx expo install <pkg>` when `api.expo.dev` is reachable.

## 5. External services and API keys

| Service | Needed? | Cost | Notes |
|---|---|---|---|
| Device GPS | Yes (Phase 4) | Free | Works offline |
| Apple Maps (iOS) | Yes (Phase 4) | Free, no key | Default `react-native-maps` provider on iOS |
| Google Maps SDK (Android) | Optional | Free for mobile SDK map loads | Only for your own builds (Expo Go has its own). Without it, OpenStreetMap is used. Restrict the key to the app's package + SHA-1 |
| Text-to-speech | Yes (Phase 3) | Free | On-device engines via expo-speech |
| Supabase | Optional (Phase 9) | Free tier | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The anon key is public by design; data is protected with Row Level Security. Never ship a service-role key |
| EAS Build | Needed for locked-screen GPS | Free tier | See docs/ANDROID_BUILD.md; or build locally with `npx expo run:android` |

No secrets live in source. `.env` is git-ignored and `.env.example` documents every variable.

## 6. Database design (Phase 6, SQLite; mirrored in Supabase in Phase 9)

All ids are text (client-generated) so offline-created rows sync without remapping. Timestamps are
epoch milliseconds. Every syncable table has `updated_at` and `deleted_at` (soft delete for sync).

```sql
user_profiles     (id PK, display_name, age, weight_kg, height_cm, fitness_level, updated_at)
app_settings      (key PK, value_json, updated_at)
activities        (id PK, type, title, started_at, ended_at, duration_sec, distance_m,
                   avg_pace_sec_per_km, calories_kcal, jump_count, workout_template_id FK→workout_templates,
                   notes, updated_at, deleted_at, synced_at)
                   INDEX (started_at DESC), INDEX (type, started_at)
gps_points        (id INTEGER PK AUTOINCREMENT, activity_id FK→activities ON DELETE CASCADE, seq,
                   latitude, longitude, altitude_m, accuracy_m, speed_mps, recorded_at, segment)
                   UNIQUE (activity_id, seq), INDEX (activity_id, seq)
workout_templates (id PK, name, kind, warmup_sec, cooldown_sec, rounds, intensity, voice, vibration,
                   is_preset, updated_at, deleted_at)
workout_intervals (id PK, template_id FK→workout_templates ON DELETE CASCADE, position, label,
                   kind ['work'|'rest'], duration_sec)   INDEX (template_id, position)
workout_sessions  (id PK, activity_id FK→activities ON DELETE CASCADE, template_id FK, rounds_completed,
                   intervals_json, started_at, ended_at)
fitness_goals     (id PK, kind, target_value, period ['day'|'week'|'month'|'once'], activity_type,
                   starts_at, ends_at, is_active, updated_at, deleted_at)
personal_records  (id PK, kind, activity_type, value, activity_id FK→activities, achieved_at)
                   UNIQUE (kind, activity_type)
```

GPS points live in their own table, so activity lists and analytics never load route data. The
`segment` column marks pause/resume and signal-loss gaps, so a route isn't drawn across a gap.

## 7. Interval engine

- **Timestamp-based, not tick-based.** `EngineState` stores when the current running stretch
  began, the active time accumulated before it, and the timeline ranges skipped. Elapsed time and
  timeline position are derived from `Date.now()` on demand, so throttled timers, background
  periods, locked screens and app restarts never cause drift. A workout that finished while the app
  was closed is stamped with its exact completion time (`settle`).
- **Cues fire exactly once.** Each tick asks for cues in the window (last position, current
  position], covering segment starts, 3-2-1 countdowns, halfway on long efforts, and finish. After
  a long gap only the latest relevant cue plays.
- **Locked screen / background.** JS timers are suspended by the OS, so when the app is
  backgrounded mid-workout, local notifications are scheduled for every upcoming segment change
  (exact alarms on Android when permitted) and cancelled when the app returns. "Keep screen on"
  (default) avoids locking during workouts. Spoken cues while locked need background audio, which
  requires a development build (Phase 10).
- **Persistence.** Templates and the in-progress session are persisted (kv store) on every state
  change, so a workout survives the app being killed. Restored data is schema-validated and the
  timeline is rebuilt from the template.
- **Independent from GPS.** The engine knows nothing about location; Phase 4 runs both side by side.

## 8. GPS tracker

- **Sources.** In a development/production build with "Allow all the time", readings come
  from a background location task (Android foreground service with its ongoing
  notification), so tracking continues with the screen locked. Otherwise (Expo Go, or
  permission not granted) `watchPositionAsync` runs while the app is open. Only one
  source runs at a time. `RunController`, mounted at the app root, owns this lifecycle,
  so minimising the run screen never stops tracking.
- **Filtering** (`engines/gps/track.ts`): invalid or poor-accuracy (>30 m) readings,
  duplicates and out-of-order timestamps are dropped. Movement within GPS noise is
  ignored (using the device's Doppler speed when available, otherwise the readings'
  accuracy), so standing still doesn't add distance. Implausible jumps are rejected
  per activity (run 12.5 m/s, walk 6, ride 25), with recovery if the device
  consistently reports a new area. Distance is the Haversine sum between accepted
  points of the same segment; pauses open a new segment, so no distance or route line
  crosses a gap.
- **Time.** A timestamp stopwatch (manual pauses excluded). With auto-pause, the
  activity time is moving time (legs ≥ 0.5 m/s and ≤ 15 s apart).
- **Signal loss.** Status goes searching → good/fair/weak → lost (no reading for 15 s),
  announced by voice. When readings return, tracking continues automatically.
- **Persistence.** The live session is saved at most every 10 s and immediately on pause,
  finish and backgrounding. Routes are stored separately from activities
  (`RouteRepository`, the future `gps_points` table).
- **Maps.** react-native-maps: Apple Maps on iOS, Google Maps on Android when available
  (Expo Go, or a build with `GOOGLE_MAPS_ANDROID_API_KEY`), otherwise OpenStreetMap tiles
  with attribution. Users can force OpenStreetMap in Settings.

## 9. Persistence (current)

- **Profile and settings** are Zustand stores persisted with `zustand/middleware` to
  `expo-sqlite/kv-store`. Its synchronous API means stores hydrate before the first render, so the
  saved theme applies without a flash. Every read goes through `sanitizeSettings` / `sanitizeProfile`,
  which keep valid fields and default the rest, so corrupted or outdated data can't crash the app
  and new settings get sensible defaults after an upgrade.
- **Activities** are still in memory until the SQLite repository lands in Phase 6.

## 10. Privacy

- Location permission is requested only when a GPS workout starts, after a short explanation screen.
- Local-only by default. Nothing leaves the device unless the user enables sync.
- Profile fields are all optional except a display name. They are used only for calorie estimates.
- Users can export a full JSON backup or a CSV of activities through the system share sheet, delete
  all activities, and reset profile and settings (Settings → Data & privacy).
