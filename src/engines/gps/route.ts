import type { LatLng } from '@/domain/calculations/geo';

import type { TrackPoint } from './track';

/** One line per segment, so pauses don't draw a straight line across the gap. */
export function segmentsOf(points: readonly Pick<TrackPoint, 'latitude' | 'longitude' | 'segment'>[]): LatLng[][] {
  const out: LatLng[][] = [];
  let seg = -1;
  for (const p of points) {
    if (p.segment !== seg) {
      out.push([]);
      seg = p.segment;
    }
    out.at(-1)!.push({ latitude: p.latitude, longitude: p.longitude });
  }
  return out;
}
