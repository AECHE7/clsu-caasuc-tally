import "server-only";

/**
 * Lightweight in-instance revision counter bumped whenever /api/encode writes
 * results, triggers an Incoming Hype Call, or updates Ceremony Controls.
 * Allows /api/stream SSE listeners on the same warm instance to push updates
 * within seconds without waiting for cache TTLs.
 */
let revision = 0;

export function bumpLiveRevision(): void {
  revision += 1;
}

export function getLiveRevision(): number {
  return revision;
}
