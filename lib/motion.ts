/** Whether the visitor asked their device for less movement. Only call this in the browser. */
export const wantsLessMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
