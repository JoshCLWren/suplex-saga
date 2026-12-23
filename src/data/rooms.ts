import type { OverworldRoomId } from '../types';

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Where a man's feet may go in each painted room, in the 960x640 world. */
export interface RoomFloor {
  /** The foot of the back wall. */
  minY: number;
  /** Painted furniture and rings he has to walk around. */
  solid: Rect[];
}

export const ROOM_FLOORS: Record<OverworldRoomId, RoomFloor> = {
  dojo: {
    minY: 250,
    solid: [
      { left: 345, right: 615, top: 175, bottom: 330 }, // ring
      { left: 66, right: 300, top: 0, bottom: 300 }, // sofa and manager's desk
      { left: 669, right: 919, top: 0, bottom: 272 }, // closet
    ],
  },
  arena: { minY: 232, solid: [{ left: 820, right: 936, top: 0, bottom: 282 }] },
  streets: { minY: 256, solid: [] },
  jail: { minY: 306, solid: [{ left: 56, right: 194, top: 430, bottom: 562 }] },
  bank: { minY: 250, solid: [{ left: 90, right: 310, top: 0, bottom: 288 }, { left: 650, right: 870, top: 0, bottom: 288 }] },
  grocery: { minY: 325, solid: [{ left: 0, right: 176, top: 440, bottom: 566 }] },
};

/** The three painted cells: their centres and the doorway the bars cover. */
export const JAIL_CELLS = { xs: [184, 481, 777], halfWidth: 93, top: 122, bottom: 297 };

/** Where a locked-up man can pace, and where he and the others stand. */
export const CELL_PEN = { minX: 410, maxX: 552, minY: 250, maxY: 290 };
export const CELL_STAND_Y = 280;

export const isSolid = (room: OverworldRoomId, x: number, y: number): boolean =>
  ROOM_FLOORS[room].solid.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom);
