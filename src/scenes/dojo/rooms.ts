// Building each room: floor, furniture, stations, doors and signs.
import { solesY } from '../shadow';
import { addRoomStaff } from '../roomStaff';
import Phaser from 'phaser';
import { CELL_STAND_Y, JAIL_CELLS } from '../../data/rooms';
import { gameState } from '../../systems/gameState';
import type { OverworldRoomId } from '../../types';
import { WORLD_W, WORLD_H, SIGN_MARGIN, DOORSTEP } from './types';
import { spawnGroundWeapons } from './mapWeapons';
import { setTalkTarget } from './encounters';
import type { DojoScene } from '../DojoScene';
import type { EncountersDojo } from './encounters';
import type { MapWeaponsDojo } from './mapWeapons';

/** All this module may touch of the scene. */
export type RoomsDojo = Pick<
  DojoScene,
  | 'beltSprite'
  | 'cellBars'
  | 'highlightRing'
  | 'hoveredWrestlerId'
  | 'interactables'
  | 'playerShadow'
  | 'rebuildDojoScouts'
  | 'refreshPlayerSprite'
  | 'roomLayer'
  | 'signs'
  | 'staff'
  | 'syncWeapons'
> &
  EncountersDojo &
  MapWeaponsDojo;

export function clearRoomVisuals(dojo: RoomsDojo): void {
  dojo.balloon?.destroy();
  dojo.balloon = undefined;
  dojo.roomLayer.removeAll(true);
  dojo.cellBars?.destroy();
  dojo.cellBars = undefined;
  dojo.staff.forEach((o) => o.destroy());
  dojo.staff = [];
  dojo.signs = [];
  dojo.beltSprite = null;
  dojo.interactables = [];
  if (dojo.nearestTarget) dojo.game.events.emit('dojo-proximity', null);
  dojo.nearestTarget = null;
  setTalkTarget(dojo, null);
  dojo.moveTarget = null;
  dojo.targetWrestlerId = null;
  dojo.activeInfighting = null;
  dojo.highlightRing.setVisible(false);
  dojo.rovingWrestlers.forEach((r) => {
    r.sprite.destroy();
    r.shadow.destroy();
    r.label.destroy();
    r.hpBarBg.destroy();
    r.hpBarFill.destroy();
  });
  dojo.rovingWrestlers = [];
  dojo.groundWeapons.forEach((gw) => {
    gw.container.destroy();
    gw.label.destroy();
  });
  dojo.groundWeapons = [];
  dojo.hoveredWrestlerId = null;
}

export function buildRoom(
  dojo: RoomsDojo,
  room: OverworldRoomId,
  repositionPlayer: boolean,
  from?: OverworldRoomId
): void {
  clearRoomVisuals(dojo);
  dojo.encounterCooldown = 1.4;

  dojo.roomLayer.add(dojo.add.image(0, 0, `room_${room}`).setOrigin(0).setDisplaySize(WORLD_W, WORLD_H));
  dojo.staff = addRoomStaff(dojo.phaserScene, room, WORLD_W, WORLD_H);

  if (room === 'dojo') {
    buildDojoRoom(dojo);
  } else if (room === 'arena') {
    buildArenaRoom(dojo);
  } else if (room === 'streets') {
    buildStreetsRoom(dojo);
  } else if (room === 'jail') {
    buildJailRoom(dojo);
  } else if (room === 'bank') {
    buildBankRoom(dojo);
  } else if (room === 'grocery') {
    buildGroceryRoom(dojo);
  }

  if (repositionPlayer && dojo.player) {
    const trappedInCell = room === 'jail' && gameState.data.inJail;
    // Out on the street you stand in front of the building you just left
    const door = room === 'streets' ? dojo.interactables.find((i) => i.id === `door_${from}`) : undefined;
    const px = trappedInCell ? 515 : (door?.x ?? 480);
    const py = trappedInCell ? CELL_STAND_Y : door ? door.y + DOORSTEP : room === 'jail' ? 460 : 520;
    dojo.player.setPosition(px, py).setDepth(py);
    dojo.playerShadow.setPosition(px, solesY(dojo.player, py)).setDepth(py - 1);
    gameState.data.playerPos = { x: px, y: py };
  }

  dojo.rebuildDojoScouts();
  spawnGroundWeapons(dojo);
  if (dojo.player) {
    dojo.refreshPlayerSprite();
    dojo.playerShadow.setDisplaySize(60 * dojo.people, 18 * dojo.people).setY(solesY(dojo.player, dojo.player.y));
  }
  dojo.syncWeapons();
}

export function buildDojoRoom(dojo: RoomsDojo): void {
  addStationLabel(dojo, 180, 130, 'MANAGERS LOUNGE', '#da77f2');
  addStationLabel(dojo, 795, 88, 'TEAM CLOSET', '#ffd447');

  const ring = dojo.add.image(480, 270, 'prop_ring').setScale(0.66);
  dojo.roomLayer.add(ring);
  addStationLabel(dojo, 480, 162, 'WRESTLING RING & PROMOTER', '#ffd447');

  const heavyBag = dojo.add.image(145, 390, 'prop_heavy_bag').setScale(0.54);
  dojo.roomLayer.add(heavyBag);
  addStationLabel(dojo, 145, 322, 'HEAVY BAG (+STRIKE)', '#ff7675');

  const squatRack = dojo.add.image(815, 390, 'prop_squat_rack').setScale(0.54);
  dojo.roomLayer.add(squatRack);
  addStationLabel(dojo, 815, 296, 'SQUAT RACK (+GRAPPLE)', '#74b9ff');

  addStationLabel(dojo, 480, WORLD_H - 26, '▼ EXIT TO STREETS ▼', '#38d9ff');

  dojo.beltSprite = dojo.add.image(330, 150, 'prop_belt').setScale(0.24);
  dojo.beltSprite.setVisible(gameState.data.champion);
  dojo.roomLayer.add(dojo.beltSprite);

  dojo.interactables = [
    {
      id: 'ring',
      kind: 'ring',
      label: 'WRESTLING RING',
      sublabel: 'Matches, Handicap Bouts, Title Shots & Ring Drills',
      x: 480,
      y: 368,
      radius: 92,
    },
    {
      id: 'heavy_bag',
      kind: 'heavy_bag',
      label: 'HEAVY BAG',
      sublabel: 'L/R Punch Speed + O2 Training (+STRIKE)',
      x: 145,
      y: 425,
      radius: 85,
    },
    {
      id: 'squat_rack',
      kind: 'squat_rack',
      label: 'SQUAT RACK',
      sublabel: 'Rhythm Rep Lifting (+GRAPPLE, Neck Risk!)',
      x: 815,
      y: 425,
      radius: 85,
    },
    {
      id: 'managers',
      kind: 'managers',
      label: 'MANAGERS LOUNGE',
      sublabel: 'Scout & Hire Ringside Managers (Big Bonus + Drawback!)',
      x: 200,
      y: 318,
      radius: 76,
    },
    {
      id: 'closet',
      kind: 'closet',
      label: 'TEAM CLOSET',
      sublabel: 'Team Colors, Outfits & Popularity Upgrades',
      x: 795,
      y: 290,
      radius: 74,
    },
    {
      id: 'door_streets',
      kind: 'door',
      label: 'DOWNTOWN STREETS',
      sublabel: 'Step outside for Arena, Street Fights, Bank, Jail & Grocery',
      targetRoom: 'streets',
      x: 480,
      y: WORLD_H - 36,
      radius: 68,
    },
  ];
}

export function buildArenaRoom(dojo: RoomsDojo): void {
  const ring = dojo.add.image(480, 250, 'prop_ring').setScale(0.74);
  dojo.roomLayer.add(ring);

  addStationLabel(dojo, 480, 142, 'MAIN EVENT CHAMPIONSHIP RING', '#ffd447');
  addStationLabel(dojo, 878, 180, 'VIP MANAGERS DESK', '#da77f2');
  addStationLabel(dojo, 480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

  dojo.interactables = [
    {
      id: 'ring',
      kind: 'ring',
      label: 'MAIN EVENT RING & PROMOTER',
      sublabel: 'Title Matches, Handicap Bouts, Steel Cage & Gauntlet!',
      x: 480,
      y: 356,
      radius: 96,
    },
    {
      id: 'managers',
      kind: 'managers',
      label: 'VIP MANAGERS DESK',
      sublabel: 'Hire or Switch Ringside Managers!',
      x: 858,
      y: 305,
      radius: 82,
    },
    {
      id: 'door_streets',
      kind: 'door',
      label: 'EXIT TO STREETS',
      sublabel: 'Step outside to Downtown Streets',
      targetRoom: 'streets',
      x: 480,
      y: WORLD_H - 36,
      radius: 72,
    },
  ];
}

export function buildStreetsRoom(dojo: RoomsDojo): void {
  // The painted buildings, left to right, by the middle of each door
  const doors: Array<{ x: number; title: string; room: OverworldRoomId }> = [
    { x: 116, title: 'DOJO', room: 'dojo' },
    { x: 311, title: 'ARENA', room: 'arena' },
    { x: 505, title: 'COUNTY JAIL', room: 'jail' },
    { x: 689, title: 'METRO BANK', room: 'bank' },
    { x: 857, title: 'GROCERY', room: 'grocery' },
  ];
  for (const d of doors) {
    addStationLabel(dojo, d.x, 36, d.title, '#ffd447');
    dojo.interactables.push({
      id: `door_${d.room}`,
      kind: 'door',
      label: `ENTER ${d.title}`,
      sublabel: `Go inside ${d.title}`,
      targetRoom: d.room,
      x: d.x,
      y: 264,
      radius: 62,
    });
  }
  addStationLabel(dojo, 480, 608, 'DOWNTOWN STREETS — STREET FIGHTS & ROBBING', '#38d9ff');
}

export function buildJailRoom(dojo: RoomsDojo): void {
  const { xs, halfWidth, top, bottom } = JAIL_CELLS;
  xs.forEach((cx, i) => addStationLabel(dojo, cx, top - 58, `CELL #${i + 1}`, '#cbd5e8'));

  // Iron bars in front of the men in the cells. Not in roomLayer: its children ignore their own depth.
  const bars = (dojo.cellBars = dojo.add.graphics().setDepth(bottom));
  xs.forEach((cx) => {
    bars.lineStyle(4, 0x94a3b8, 0.95);
    for (let bx = cx - halfWidth + 12; bx < cx + halfWidth; bx += 23) {
      bars.lineBetween(bx, top, bx, bottom);
    }
    bars.lineStyle(5, 0x475569, 1);
    bars.lineBetween(cx - halfWidth, (top + bottom) / 2, cx + halfWidth, (top + bottom) / 2);
  });

  addStationLabel(dojo, 125, 340, 'WARDEN / BAIL DESK', '#ffd447');
  addStationLabel(dojo, 480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

  dojo.interactables = [
    ...(gameState.data.inJail
      ? [
          {
            id: 'cell_bars',
            kind: 'jail_desk' as const,
            label: 'CELL #2 IRON BARS (BREAKOUT / BAIL)',
            sublabel: 'Attempt a Breakout (Cop Wrestlers respond!), Pay Bail, or Check Sentence Timer',
            x: 481,
            y: CELL_STAND_Y,
            radius: 90,
          },
        ]
      : []),
    {
      id: 'jail_desk',
      kind: 'jail_desk',
      label: gameState.data.inJail ? 'WARDEN DESK (LOCKDOWN)' : 'WARDEN / RIOT DESK',
      sublabel: gameState.data.inJail
        ? 'Pay Bail OR attempt Breakout against Cop Wrestlers!'
        : 'Click any cell to Bail Out or start a Jailbreak Riot • Clear Wanted Heat here!',
      x: 210,
      y: 475,
      radius: 85,
    },
    {
      id: 'door_streets',
      kind: 'door',
      label: 'EXIT TO STREETS',
      sublabel: 'Leave County Jail',
      targetRoom: 'streets',
      x: 480,
      y: WORLD_H - 36,
      radius: 72,
    },
  ];
}

export function buildBankRoom(dojo: RoomsDojo): void {
  addStationLabel(dojo, 480, 40, 'METRO BANK VAULT (VAULT HEIST BRAWL)', '#ffd447');
  addStationLabel(dojo, 480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

  dojo.interactables = [
    {
      id: 'bank_vault',
      kind: 'bank_vault',
      label: 'METRO BANK VAULT',
      sublabel: 'Trigger a high-stakes Vault Heist Brawl ($260+ Cash!)',
      x: 480,
      y: 265,
      radius: 85,
    },
    {
      id: 'door_streets',
      kind: 'door',
      label: 'EXIT TO STREETS',
      sublabel: 'Step back onto Downtown Streets',
      targetRoom: 'streets',
      x: 480,
      y: WORLD_H - 36,
      radius: 72,
    },
  ];
}

export function buildGroceryRoom(dojo: RoomsDojo): void {
  addStationLabel(dojo, 480, 36, 'POWER-MART GROCERY — SUPERMARKET AISLE BRAWL', '#ffd447');
  addStationLabel(dojo, 184, 122, 'PRODUCE & FRUIT', '#ffd447');
  addStationLabel(dojo, 480, 92, 'PROTEIN & SHAKES', '#ffd447');
  addStationLabel(dojo, 780, 122, 'SNACKS & DRINKS', '#ffd447');
  addStationLabel(dojo, 105, 346, 'CHECKOUT & ITEMS', '#2ed573');
  addStationLabel(dojo, 480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

  dojo.interactables = [
    {
      id: 'grocery_checkout',
      kind: 'grocery_checkout',
      label: 'GROCERY CHECKOUT',
      sublabel: 'Buy Protein Shakes, Electro-Bolts & Supplies!',
      x: 200,
      y: 470,
      radius: 82,
    },
    {
      id: 'door_streets',
      kind: 'door',
      label: 'EXIT TO STREETS',
      sublabel: 'Step back onto Downtown Streets',
      targetRoom: 'streets',
      x: 480,
      y: WORLD_H - 36,
      radius: 72,
    },
  ];
}

export function addStationLabel(
  dojo: RoomsDojo,
  x: number,
  y: number,
  text: string,
  color: string
): Phaser.GameObjects.Text {
  const t = dojo.add
    .text(x, y, text, {
      fontFamily: 'ChakraPetch, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color,
      backgroundColor: '#0b1230e8',
      padding: { x: 8, y: 3 },
    })
    .setOrigin(0.5)
    .setDepth(900);
  dojo.roomLayer.add(t);
  dojo.signs.push({ text: t, words: text, x });
  return t;
}

/** A sign whose place is off the side of the screen waits at that edge with an arrow. */
export function keepSignsInView(dojo: RoomsDojo): void {
  const { left, right } = dojo.cameras.main.worldView;
  for (const { text, words, x } of dojo.signs) {
    if (!text.active) continue;
    const side = x < left ? -1 : x > right ? 1 : 0;
    text.setText(side < 0 ? `◀ ${words}` : side > 0 ? `${words} ▶` : words);
    const half = text.width / 2 + SIGN_MARGIN;
    text.setX(Phaser.Math.Clamp(x, Math.min(left + half, right - half), Math.max(left + half, right - half)));
  }
}
