# PaceFlow

A personal fitness and GPS tracking app for Android and iOS: run tracking, a flexible interval
training engine, skipping workouts, activity history, analytics and goals. It's local-first,
works offline and needs no subscription.

Built with Expo (SDK 58), React Native, TypeScript, Expo Router, Zustand and Zod.

## Status

| Phase | Scope | Status |
|---|---|---|
| 1 | Architecture, navigation, design system, home dashboard | ✅ Done |
| 2 | Profile, settings, persistence, export, personalised dashboard | ✅ Done |
| 3 | Interval training engine (voice + vibration) | ✅ Done |
| 4 | GPS tracker, live map, splits, run + intervals | ✅ Done |
| 5 | Skipping tracker + other activity types | ⏳ Next |
| 6 | Activity history + SQLite | |
| 7 | Analytics, charts, personal records | |
| 8 | Goals, notifications, training plans | |
| 9 | Supabase sync (optional) | |
| 10 | Testing, optimisation, store builds | |

## Getting started

Requirements: Node 20+ and the Expo Go app, or an Android emulator / iOS simulator.

```bash
npm install
npm start          # then press a (Android), i (iOS), or scan the QR code with Expo Go
npm run web        # quick preview in a browser
```

To install PaceFlow like a normal app (no Expo Go, works offline, GPS with the screen
locked), follow [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).

Everything also runs in **Expo Go**, including GPS tracking while the app is open. To keep
recording with the screen locked, install your own build. It's free for Android; see
[docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).

In development, **Profile → Load sample activities (dev)** fills the dashboard with example
history. The button doesn't exist in production builds.

### Quality checks

```bash
npm test           # unit tests (GPS filtering, splits, interval engine + timer accuracy, stats, persistence)
npm run typecheck  # TypeScript, strict mode
```

## App icon and splash

The icon (a running route drawing a "P") is defined once in `assets/brand/mark.js`. After
changing it, regenerate every icon, adaptive-icon layer, splash and notification asset with:

```bash
npm run icons
```

## Configuration

Copy `.env.example` to `.env`. Every value is optional. With nothing set, the app runs fully
offline in local-only mode. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#5-external-services-and-api-keys)
for which services are free and which keys they need.

## Project layout

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for layers, folder structure, navigation,
dependencies and the database design.
