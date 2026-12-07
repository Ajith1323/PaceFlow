import { haversineDistanceM, isValidCoordinate } from '@/domain/calculations/geo';

/** A location reading as delivered by the device (subset of expo-location's object). */
export type RawFix = {
  latitude: number;
  longitude: number;
  /** Horizontal accuracy radius in metres (lower is better); null when unknown. */
  accuracy: number | null;
  altitude: number | null;
  /** Device-reported speed in m/s; null or negative when unknown. */
  speed: number | null;
  /** Epoch ms. */
  timestamp: number;
};

/** A point kept on the route. `segment` increases after each pause so routes aren't drawn across gaps. */
export type TrackPoint = {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  timestamp: number;
  segment: number;
  /** Cumulative distance at this point, metres. */
  distanceM: number;
};

export type RejectReason = 'invalid' | 'accuracy' | 'stale' | 'jitter' | 'jump';

export type TrackState = {
  points: TrackPoint[];
  distanceM: number;
  /** Time spent actually moving (sum of plausible moving legs), ms. */
  movingMs: number;
  segment: number;
  /** True when the next accepted point starts a new segment (after a pause or at the start). */
  segmentOpen: boolean;
  /** Last reading of any kind, for signal status. */
  lastFix?: { timestamp: number; accuracy: number | null };
  rejected: Record<RejectReason, number>;
  /** Consecutive jump rejections; enough in a row means the earlier point was the outlier. */
  consecutiveJumps: number;
};

/** Device speed below this means standing still, m/s. */
export const STATIONARY_SPEED_MPS = 0.4;
/** Smallest movement counted when the device reports no speed, metres. */
export const MIN_MOVE_M = 4;

/** After this many jumps in a row, restart the segment at the new position (no distance added). */
export const JUMP_RECOVERY_COUNT = 5;

export type TrackOptions = {
  /** Readings less accurate than this are ignored, metres. */
  maxAccuracyM: number;
  /** Faster than this between two points is treated as a GPS jump, m/s. */
  maxSpeedMps: number;
  /** Legs slower than this don't count as moving time, m/s. */
  minMovingSpeedMps: number;
  /** Legs longer than this (gaps) don't count as moving time, ms. */
  maxMovingGapMs: number;
};

/** Sensible defaults per activity. Cycling allows higher speeds. */
export function trackOptionsFor(kind: 'run' | 'walk' | 'cycle'): TrackOptions {
  return {
    maxAccuracyM: 30,
    maxSpeedMps: kind === 'cycle' ? 25 : kind === 'walk' ? 6 : 12.5,
    minMovingSpeedMps: kind === 'cycle' ? 1.0 : 0.5,
    maxMovingGapMs: 15_000,
  };
}

export const initialTrack = (): TrackState => ({
  points: [],
  distanceM: 0,
  movingMs: 0,
  segment: 0,
  segmentOpen: true,
  rejected: { invalid: 0, accuracy: 0, stale: 0, jitter: 0, jump: 0 },
  consecutiveJumps: 0,
});

/** Call on pause/resume: the next accepted point starts a new segment with no distance from the gap. */
export const openSegment = (s: TrackState): TrackState => (s.segmentOpen ? s : { ...s, segmentOpen: true });

export type FixResult = { state: TrackState; accepted: boolean; reason?: RejectReason };

/**
 * Adds a reading to the track if it passes the quality filters:
 * - invalid coordinates or poor accuracy are ignored;
 * - out-of-order or repeated timestamps are ignored (duplicates);
 * - movement smaller than the GPS noise is ignored (prevents "jitter distance"
 *   accumulating while standing still);
 * - implausibly fast movement is ignored (GPS jumps/multipath).
 * Distance is only ever added between two accepted points of the same segment.
 */
export function addFix(state: TrackState, fix: RawFix, opts: TrackOptions): FixResult {
  const reject = (reason: RejectReason, keepSignal = true): FixResult => ({
    state: {
      ...state,
      lastFix: keepSignal ? { timestamp: Math.max(fix.timestamp, state.lastFix?.timestamp ?? 0), accuracy: fix.accuracy } : state.lastFix,
      rejected: { ...state.rejected, [reason]: state.rejected[reason] + 1 },
    },
    accepted: false,
    reason,
  });

  if (!isValidCoordinate(fix) || !Number.isFinite(fix.timestamp)) return reject('invalid', false);

  const last = state.points.at(-1);
  if (last && fix.timestamp <= last.timestamp) return reject('stale', false);
  if (fix.accuracy === null || !Number.isFinite(fix.accuracy) || fix.accuracy > opts.maxAccuracyM) return reject('accuracy');

  const lastFix = { timestamp: fix.timestamp, accuracy: fix.accuracy };
  const point = (segment: number, distanceM: number): TrackPoint => ({
    latitude: fix.latitude,
    longitude: fix.longitude,
    accuracy: fix.accuracy as number,
    altitude: fix.altitude ?? undefined,
    timestamp: fix.timestamp,
    segment,
    distanceM,
  });

  // First point of the route, or first point after a pause: no distance from the gap.
  if (!last || state.segmentOpen) {
    const segment = last ? state.segment + 1 : 0;
    return {
      state: { ...state, points: [...state.points, point(segment, state.distanceM)], segment, segmentOpen: false, lastFix, consecutiveJumps: 0 },
      accepted: true,
    };
  }

  const d = haversineDistanceM(last, fix);
  const dt = fix.timestamp - last.timestamp;

  // Ignore movement that is just GPS noise. When the device reports its own speed
  // (Android derives it from satellite Doppler, which is reliable), "not moving"
  // readings within ~1.5× the accuracy radius are jitter, while "moving" readings
  // keep fine detail. Without a speed, ignore anything within the average accuracy
  // of the two readings.
  const deviceSpeed = fix.speed !== null && Number.isFinite(fix.speed) && fix.speed >= 0 ? fix.speed : undefined;
  const avgAccuracy = (last.accuracy + fix.accuracy) / 2;
  const isJitter =
    deviceSpeed === undefined
      ? d < Math.max(MIN_MOVE_M, avgAccuracy)
      : deviceSpeed < STATIONARY_SPEED_MPS
        ? d < Math.max(last.accuracy, fix.accuracy) * 1.5
        : // Device confirms movement: keep fine detail for an accurate route.
          d < Math.max(2, avgAccuracy * 0.3);
  if (isJitter) return reject('jitter');

  if (d / (dt / 1000) > opts.maxSpeedMps) {
    if (state.consecutiveJumps + 1 >= JUMP_RECOVERY_COUNT) {
      // The device consistently reports this new area: trust it and restart the
      // segment here, without adding the jump's distance.
      const segment = state.segment + 1;
      return {
        state: { ...state, points: [...state.points, point(segment, state.distanceM)], segment, segmentOpen: false, lastFix, consecutiveJumps: 0 },
        accepted: true,
      };
    }
    const r = reject('jump');
    return { ...r, state: { ...r.state, consecutiveJumps: state.consecutiveJumps + 1 } };
  }

  const distanceM = state.distanceM + d;
  const legSpeed = d / (dt / 1000);
  const moving = dt <= opts.maxMovingGapMs && legSpeed >= opts.minMovingSpeedMps;

  return {
    state: {
      ...state,
      points: [...state.points, point(state.segment, distanceM)],
      distanceM,
      movingMs: state.movingMs + (moving ? dt : 0),
      lastFix,
      consecutiveJumps: 0,
    },
    accepted: true,
  };
}

/**
 * Current pace from the last `windowMs` of the track (default 30 s), in sec/km.
 * Undefined when there's too little recent movement to be meaningful.
 */
export function currentPaceSecPerKm(state: TrackState, now: number, windowMs = 30_000, minDistanceM = 20): number | undefined {
  const pts = state.points;
  const last = pts.at(-1);
  if (!last || now - last.timestamp > 15_000) return undefined; // stale: stopped or lost signal
  let i = pts.length - 1;
  while (i > 0 && pts[i - 1]!.segment === last.segment && last.timestamp - pts[i - 1]!.timestamp <= windowMs) i--;
  const first = pts[i]!;
  const dist = last.distanceM - first.distanceM;
  const dt = last.timestamp - first.timestamp;
  if (dist < minDistanceM || dt <= 0) return undefined;
  return dt / 1000 / (dist / 1000);
}

/** Current speed in m/s: the device's own reading when plausible, else derived from the track. */
export function currentSpeedMps(state: TrackState, now: number, deviceSpeed: number | null | undefined): number {
  if (deviceSpeed !== null && deviceSpeed !== undefined && deviceSpeed >= 0 && Number.isFinite(deviceSpeed)) return deviceSpeed;
  const pace = currentPaceSecPerKm(state, now);
  return pace ? 1000 / pace : 0;
}

/** Average pace in sec/km over `activeMs` of activity, or undefined before 50 m. */
export function averagePaceSecPerKm(distanceM: number, activeMs: number): number | undefined {
  if (distanceM < 50 || activeMs <= 0) return undefined;
  return activeMs / 1000 / (distanceM / 1000);
}
