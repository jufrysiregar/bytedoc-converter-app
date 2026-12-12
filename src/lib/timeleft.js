/**
 * Pure countdown maths for the completion screen's "file available time" modal.
 * Kept DOM-free so the ticking rules can be unit-tested.
 */

/** The window shown when a result appears: 01:59:59 */
export const EXPIRY_SECONDS = 60 * 60 + 59 * 60 + 59 // 7199

/** total seconds -> padded {h, m, s} */
export function splitHMS(total) {
  const t = Math.max(0, Math.floor(Number(total) || 0))
  return {
    h: String(Math.floor(t / 3600)).padStart(2, '0'),
    m: String(Math.floor((t % 3600) / 60)).padStart(2, '0'),
    s: String(t % 60).padStart(2, '0'),
  }
}

/** Seconds left given a deadline and "now", never negative. */
export function remainingSeconds(deadline, now) {
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}
