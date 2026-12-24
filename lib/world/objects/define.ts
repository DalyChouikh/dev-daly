import type * as THREE from "three";
import type { ROOM_OBJECTS, RoomObjectId } from "../catalogue";

/** Where a label sits next to an open object, and the part its line points at. */
export interface LabelAnchor {
  node: THREE.Object3D;
  /** -1 puts the label on the left, 1 on the right. */
  side: -1 | 1;
  /** From -1 (bottom) to 1 (top) of the open object. */
  height: number;
}

type LabelId<Id extends RoomObjectId> = (typeof ROOM_OBJECTS)[Id][number];

/** A small idle movement of an object. */
export interface IdleMovement {
  /** `open` is 0 while the object is closed and 1 once it has come apart. */
  animate?: (time: number, open: number) => void;
  /** True while it moves so fast that every frame counts. The room draws less often when nothing happens. */
  isBusy?: (time: number) => boolean;
}

/** A project's object: its pieces, its label positions and an optional idle movement. */
export interface RoomObject extends IdleMovement {
  root: THREE.Group;
  anchors: Record<string, LabelAnchor>;
}

/** Checks that an object has an anchor for every label listed in the catalogue. */
export function defineObject<Id extends RoomObjectId>(
  _id: Id,
  root: THREE.Group,
  anchors: Record<LabelId<Id>, LabelAnchor>,
  animate?: IdleMovement["animate"],
  isBusy?: IdleMovement["isBusy"],
): RoomObject {
  return { root, anchors, animate, isBusy };
}
