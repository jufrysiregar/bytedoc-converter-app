/**
 * Pure progress maths for the Photo Studio AI overlay.
 *
 * The engine only emits a handful of STAGE jumps (0.25 / 0.75 / 0.95 / 1).
 * Showing those raw is what made the number sit at "90%" and then vanish, so the
 * UI eases the displayed value towards the target every animation frame.
 */

/**
 * One eased step towards the target.
 * @param current  what is shown now (0..1)
 * @param target   the engine's stage value (0..1)
 * @param dt       ms since the previous frame
 * @param tau      ms constant: bigger = slower, calmer ramp
 * @returns {{value:number, settled:boolean}}
 */
export function easeStep(current, target, dt, tau = 140) {
  const gap = target - current
  if (Math.abs(gap) < 0.004) return { value: target, settled: true }
  const clamped = Math.max(0, Math.min(64, dt))
  const next = current + gap * Math.min(1, clamped / tau)
  return { value: Math.min(1, Math.max(0, next)), settled: false }
}

/**
 * How long to wait before the next 0..1 frame, so the bar always keeps moving
 * even when the engine is silent for a while.
 */
export const easeFramesToLand = (tau = 140) => Math.ceil(Math.log(0.004) / Math.log(1 - 16 / tau))

/**
 * Gate for the native colour picker: it fires on every pointer tick while
 * dragging, and each tick would rebuild a full composite. The label may follow
 * the finger, the canvas may not.
 * @returns ms to wait before applying this value (0 = apply now)
 */
export function colourGate(now, lastApplied, minGap = 150) {
  const since = now - (lastApplied || 0)
  return since >= minGap ? 0 : minGap - since
}

/** Stage label for a fraction of the bar. */
export function stageOf(fraction, stages) {
  if (fraction < stages.load) return 'load'
  if (fraction < stages.segment) return 'segment'
  if (fraction < stages.refine) return 'refine'
  return 'apply'
}
