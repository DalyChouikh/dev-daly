import type { RoomObjectId } from "../catalogue";
import { createBoombox } from "./boombox";
import type { RoomObject } from "./define";
import { createEasel } from "./easel";
import { createHand } from "./hand";
import { createHat } from "./hat";
import { createLantern } from "./lantern";
import { createMailbox } from "./mailbox";
import { createPencilCup } from "./pencil-cup";
import { createPhone } from "./phone";
import { createPrinter } from "./printer";
import { createRolodex } from "./rolodex";
import { createScissors } from "./scissors";
import { createTaskBoard } from "./task-board";

/** To add an object: list it in the catalogue, draw it in its own file, and add it here. */
export const OBJECT_BUILDERS: Record<RoomObjectId, () => RoomObject> = {
  boombox: createBoombox,
  easel: createEasel,
  hand: createHand,
  hat: createHat,
  lantern: createLantern,
  mailbox: createMailbox,
  "pencil-cup": createPencilCup,
  phone: createPhone,
  printer: createPrinter,
  rolodex: createRolodex,
  scissors: createScissors,
  "task-board": createTaskBoard,
};

export type { LabelAnchor, RoomObject } from "./define";
