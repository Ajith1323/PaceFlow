/** Step size grows with the duration so both 10 s and 30 min are quick to reach. */
function stepFor(sec: number): number {
  if (sec < 60) return 5;
  if (sec < 300) return 15;
  if (sec < 1200) return 30;
  return 60;
}

/**
 * Next duration when tapping + or −, snapped to a tidy grid:
 * 0 → 5 → … → 55 → 60 → 75 → … → 5:00 → 5:30 → … → 20:00 → 21:00 …
 */
export function stepDuration(sec: number, direction: -1 | 1): number {
  if (direction > 0) {
    const step = stepFor(sec);
    return Math.floor(sec / step) * step + step;
  }
  if (sec <= 0) return 0;
  const step = stepFor(sec - 1);
  return Math.max(0, Math.ceil(sec / step) * step - step);
}
