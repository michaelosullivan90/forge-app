/**
 * "Watch demo" links for exercises.
 *
 * By default each exercise opens a YouTube search for its technique, so the
 * link always works and the player can pick a clear demo. A coach can pin a
 * specific video by adding it to CURATED_VIDEOS (key = exercise name in
 * lower case, exactly as it appears in the session).
 */

/** Coach-chosen videos. Empty until a coach adds links they trust. */
export const CURATED_VIDEOS: Record<string, string> = {};

/** Items that aren't single exercises, so a video search wouldn't help. */
const NO_VIDEO = /^(warm-up flow|walk & stretch|walk and stretch|easy jog|cool-down|rest)\b/i;

/** Turns a session name into a clean search phrase ("Chin-ups — knees elevated" → "chin-ups knees elevated"). */
export function videoQuery(name: string): string {
  return name
    .replace(/\(([^)]*)\)/g, ' $1 ')
    .replace(/[—–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Link to a demo video for an exercise, or null when a video doesn't make sense. */
export function videoUrlFor(name: string): string | null {
  if (!name || NO_VIDEO.test(name.trim())) return null;
  const curated = CURATED_VIDEOS[name.trim().toLowerCase()];
  if (curated) return curated;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${videoQuery(name)} exercise technique`)}`;
}

/** True when the link is a coach-pinned video rather than a search. */
export function isCuratedVideo(name: string): boolean {
  return Boolean(CURATED_VIDEOS[name.trim().toLowerCase()]);
}
