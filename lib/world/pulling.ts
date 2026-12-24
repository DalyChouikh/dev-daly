/** Lets a finger, or a mouse, pull the desk sideways. The stage's touch-action keeps up and down for the page. */
import type { DeskWalk } from "./desk";

/** A tap moves a little too. Only from this many pixels on is it a pull. */
const TAP_ROOM = 8;
/** A finger that has rested this long before it lets go has lost its speed, in milliseconds. */
const REST = 90;

interface Pull {
  pointer: number;
  from: number;
  /** Where the finger was last, and when. */
  x: number;
  at: number;
  /** In screens per second, positive towards the right part of the desk. */
  speed: number;
  started: boolean;
}

/** Starts listening. `canPull` says whether the desk is there to be pulled. Returns how to stop. */
export function listenForPulls(stage: HTMLElement, desk: DeskWalk, canPull: () => boolean): () => void {
  let pull: Pull | null = null;
  let justPulled = false;
  const width = () => stage.clientWidth;

  const onDown = (event: PointerEvent) => {
    justPulled = false;
    if (!event.isPrimary || event.button !== 0 || !canPull()) return;
    pull = { pointer: event.pointerId, from: event.clientX, x: event.clientX, at: event.timeStamp, speed: 0, started: false };
  };
  const onMove = (event: PointerEvent) => {
    if (pull?.pointer !== event.pointerId) return;
    if (!pull.started) {
      if (Math.abs(event.clientX - pull.from) < TAP_ROOM) return;
      pull.started = justPulled = true;
      stage.setPointerCapture(event.pointerId);
      desk.grab();
    }
    const time = Math.max(1, event.timeStamp - pull.at);
    pull.speed = (pull.speed + ((pull.x - event.clientX) / width() / time) * 1000) / 2;
    pull.x = event.clientX;
    pull.at = event.timeStamp;
    desk.pull((pull.from - event.clientX) / width());
  };
  const onEnd = (event: PointerEvent) => {
    if (pull?.pointer !== event.pointerId) return;
    const { started, from, speed, at } = pull;
    pull = null;
    if (!started) return;
    // The click belongs to this pull only if it comes right away. A keyboard or a screen reader clicks without a finger.
    setTimeout(() => {
      justPulled = false;
    });
    // The browser takes the finger away when it decides that the page scrolls. Then the desk goes back.
    const cancelled = event.type === "pointercancel";
    desk.release(cancelled ? 0 : (from - event.clientX) / width(), cancelled || event.timeStamp - at > REST ? 0 : speed);
  };
  /** Letting go after a pull is not a click on whatever lies under the finger. */
  const onClick = (event: MouseEvent) => {
    if (!justPulled) return;
    justPulled = false;
    event.stopPropagation();
    event.preventDefault();
  };

  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onEnd);
  stage.addEventListener("pointercancel", onEnd);
  stage.addEventListener("click", onClick, true);
  return () => {
    stage.removeEventListener("pointerdown", onDown);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerup", onEnd);
    stage.removeEventListener("pointercancel", onEnd);
    stage.removeEventListener("click", onClick, true);
  };
}
