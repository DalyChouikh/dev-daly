/** Where the page has to be scrolled to for a moment of the story, and the other way round. */
import { PORTRAIT } from "./labels";
import { momentAfter, stepsBefore, stopsFor } from "./timeline";

/** Screens that are moved with a finger. app/portfolio.css has the same query. */
export const TOUCH = "(pointer: coarse)";

const stops = (): readonly number[] | null => {
  const portrait = window.matchMedia(PORTRAIT).matches;
  return portrait || window.matchMedia(TOUCH).matches ? stopsFor(portrait) : null;
};

/** Whether the story moves from stop to stop here, instead of freely. */
export const hasStops = (): boolean => stops() !== null;

/**
 * Pixels of scrolling per step of the story. They are read from the section itself, because the
 * window's own height changes while phones show and hide their address bar.
 */
function stepOf(track: HTMLElement): number {
  const style = getComputedStyle(track);
  const [step, steps] = ["--step", "--steps"].map((name) => Number(style.getPropertyValue(name)));
  return (track.offsetHeight * step) / (steps * step + 1);
}

/** Reads the current moment from the scroll position. Sizes are measured once, so make a new one after a resize. */
export function createMomentReader(track: HTMLElement): () => number {
  const step = stepOf(track);
  const fixedStops = stops();
  return () => momentAfter(-track.getBoundingClientRect().top / step, fixedStops);
}

/** The scroll position of the page that shows a moment. */
export const topOfMoment = (track: HTMLElement, moment: number): number => track.offsetTop + stepsBefore(moment, stops()) * stepOf(track);
