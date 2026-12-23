/** Milliseconds per frame. Above SLOW the picture gets softer, below SMOOTH everything is fine. */
const SMOOTH = 18;
const SLOW = 21;
const PAUSE = 250;
const PATIENCE = 40;
const STEP = 0.82;
const LOWEST = 0.5;
const SAME = 0.88;

export interface QualityGovernor {
  /** Resolution scale, from about 0.45 to 1. */
  readonly scale: number;
  /** Reports how long a frame took. Returns true when the scale changed. */
  report: (milliseconds: number) => boolean;
}

/**
 * Keeps the page smooth on weak graphics cards by drawing fewer pixels.
 * If fewer pixels change nothing, the browser itself is holding the frame rate
 * (battery saver or a hidden window), so it goes back to a sharp picture.
 */
export function createQualityGovernor(): QualityGovernor {
  let scale = 1;
  let average = 14;
  let slowFrames = 0;
  let averageBefore = 0;
  let heldByBrowser = false;

  return {
    get scale() {
      return scale;
    },
    report(milliseconds) {
      if (milliseconds > PAUSE) return false;
      average += (milliseconds - average) * 0.06;
      if (average < SMOOTH) {
        slowFrames = averageBefore = 0;
        heldByBrowser = false;
        return false;
      }
      if (average <= SLOW || heldByBrowser) {
        slowFrames = 0;
        return false;
      }
      if (++slowFrames <= PATIENCE) return false;
      slowFrames = 0;
      averageBefore ||= average;
      const triedEnough = scale <= 0.6;
      if (triedEnough && average > averageBefore * SAME) {
        scale = 1;
        heldByBrowser = true;
        averageBefore = 0;
      } else if (scale > LOWEST) {
        scale *= STEP;
      } else {
        return false;
      }
      average = (SMOOTH + SLOW) / 2 + 0.5;
      return true;
    },
  };
}
