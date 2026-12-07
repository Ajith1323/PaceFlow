/**
 * Shared cue position for the active interval session: the timeline position up to
 * which cues have been played. The controller advances it on every tick; user
 * actions (skip) move it so skipped time isn't announced. `null` means the start
 * announcement hasn't been made yet.
 */
let lastPos: number | null = null;
let sessionId: string | null = null;

export const cueCursor = {
  get: (id: string) => (id === sessionId ? lastPos : null),
  set: (id: string, pos: number | null) => {
    sessionId = id;
    lastPos = pos;
  },
  /** Whether the cursor has been initialised for this session. */
  has: (id: string) => id === sessionId,
};
