// The place the bout is fought in: its paintings, ropes, cage, props, and fitting it all to the screen.
import { weaponLook, weaponScale } from '../../systems/weaponArt';
import Phaser from 'phaser';
import { isBrawl } from '../../systems/matchRules';
import { sound } from '../../systems/audio';
import { WRESTLER_SPRITE_UNIT } from '../../systems/characterRenderer';
import { FOOD } from '../../systems/food';
import { ROPE_GIVE_MS } from '../MoveStage';
import { BRAWL_ART } from './tuning';
import { openAisle, placeClerk, type ClerkBout } from './clerk';
import type { BoutRulesBout } from './boutRules';
import type { PosingBout } from './posing';
import { makePropsTappable, type PropTapBout } from './propTap';
import { ARENA_RING_BOUNDS, OPAQUE_WRESTLER_PX, RINGSIDE_BOUNDS } from './ringGeometry';
import { placeTeam, type Floor, type PlacementBout } from './placement';
import { ordinaryRingSingles, portraitRingSingles, portraitRingZoom } from './phoneComposition';
import { CORNER_ROOM } from '../Ringside';
import type { BattleScene } from '../BattleScene';
import { GYM } from '../../data/arenaFile/gym';
import {
  RING_ART,
  nearRopeOpacity,
  sideRopeSpan,
  ringFloorDepth,
  ringProjection,
  RING_MODEL,
  projectedRingMetre,
} from '../three/ring3d';

/** Where each ring's side ropes run, as fractions of the painting, left side. */
const ROPE_RUN: Record<string, readonly [number, number]> = {
  arena_indie: [0, 0.152],
  arena_warehouse: [0.135, 0.245],
  arena_stadium: [0.12, 0.258],
};
const ROPE_SLATS = 48;
/** How far down the screen the floor starts in a fight outside a ring. */
const AREA_FLOOR_TOP = 0.62;
// The painted rings start this far down their pictures; everything above is rafters and lights
const RING_ART_TOP = GYM.layout.artTop;

/** All this module may touch of the scene. */
export type ArenaBout = PropTapBout &
  Pick<
    BattleScene,
    | 'backArt'
    | 'backRopes'
    | 'bgImage'
    | 'brawl'
    | 'cageGraphics'
    | 'frontRopes'
    | 'nearPosts'
    | 'phase'
    | 'ringside'
    | 'ropesImage'
    | 'scale'
    | 'time'
    | 'totalTurns'
    | 'watcher'
  > &
  BoutRulesBout &
  PosingBout &
  PlacementBout &
  ClerkBout;

/** Brawls are fought in front of the painting of the place, its floor where the mat would start. */
export function layoutBrawlArt(bout: ArenaBout, w: number, visibleH: number): void {
  const art = bout.bgImage;
  if (!art || !bout.match.areaMatchType) return;
  const scale = Math.max(w / art.width, visibleH / art.height);
  const height = art.height * scale;
  const floor = BRAWL_ART[bout.match.areaMatchType].floor;
  const top = Phaser.Math.Clamp(visibleH * AREA_FLOOR_TOP - height * floor, visibleH - height, 0);
  art.setScale(scale).setPosition(w / 2, top + height / 2);
}

/** How much of the screen the HTML panels leave for the ring, measured where they are mounted. */
function measureHud(
  w: number,
  h: number
): { isPortraitPhone: boolean; measuredBottomReserve: number; visibleH: number; topHudSafeY: number } {
  const isPortraitPhone = w <= GYM.camera.portraitMaxWidth && h > w;
  const fallbackBottomReserve =
    h < 500
      ? Math.round(Math.max(168, h * 0.42))
      : isPortraitPhone
        ? Math.round(Math.max(305, h * 0.48))
        : Math.round(Math.max(246, h * 0.35));

  // Measure the real mounted command/status panel height so feet & pinned bodies are never covered
  let measuredBottomReserve = 0;
  if (typeof document !== 'undefined') {
    const battleBottomEl = document.querySelector<HTMLElement>('.battle-bottom');
    if (battleBottomEl) {
      const rect = battleBottomEl.getBoundingClientRect();
      if (rect.height > 40 && rect.top > 80 && rect.top < h) {
        measuredBottomReserve = Math.ceil(h - rect.top);
      }
    }
  }
  const bottomReserve = Math.min(
    Math.round(h * 0.62),
    measuredBottomReserve > 0 ? measuredBottomReserve + 6 : fallbackBottomReserve
  );
  const visibleH = Math.max(190, h - bottomReserve);

  // Measure the real top HUD height so heads never overlap the top HUD
  const fallbackTopHudSafeY = h < 500 ? 44 : isPortraitPhone ? 124 : 112;
  let measuredTopHudBottom = 0;
  if (typeof document !== 'undefined') {
    const topEl = document.querySelector<HTMLElement>('.battle-top');
    if (topEl) {
      const rect = topEl.getBoundingClientRect();
      if (rect.height > 10 && rect.bottom < visibleH - 60) {
        measuredTopHudBottom = Math.ceil(rect.bottom);
      }
    }
  }
  const topHudSafeY = Math.min(
    visibleH - 96,
    measuredTopHudBottom > 0 ? measuredTopHudBottom + 6 : fallbackTopHudSafeY
  );
  return { isPortraitPhone, measuredBottomReserve, visibleH, topHudSafeY };
}

/** Steel Cage surround when in a Steel Cage stipulation match (from clamped values). */
function drawCage(
  bout: ArenaBout,
  box: {
    w: number;
    visibleH: number;
    topHudSafeY: number;
    matLeftX: number;
    matRightX: number;
    matBottomY: number;
    topRopeScreenY: number;
    bgH: number;
  }
): void {
  const { w, visibleH, topHudSafeY, matLeftX, matRightX, matBottomY, topRopeScreenY, bgH } = box;
  if (bout.match.isSteelCage) {
    if (!bout.cageGraphics) {
      bout.cageGraphics = bout.add.graphics().setDepth(19);
    }
    const cg = bout.cageGraphics;
    cg.clear();
    const cageTop = Math.max(topHudSafeY, topRopeScreenY - bgH * 0.2);
    const cageLeft = Math.max(4, matLeftX - 18);
    const cageRight = Math.min(w - 4, matRightX + 18);
    const cageBottom = Math.min(visibleH - 4, matBottomY + 6);
    const cageW = Math.max(40, cageRight - cageLeft);
    const cageH = Math.max(40, cageBottom - cageTop);

    cg.fillStyle(0x1d2536, 0.22);
    cg.fillRect(cageLeft, cageTop, cageW, cageH);
    cg.lineStyle(1, 0x9fb0cc, 0.42);
    const step = 18;
    for (let x = cageLeft; x <= cageRight; x += step) cg.lineBetween(x, cageTop, x, cageBottom);
    for (let y = cageTop; y <= cageBottom; y += step) cg.lineBetween(cageLeft, y, cageRight, y);
    cg.lineStyle(5, 0xcbd5e8, 0.92);
    cg.strokeRect(cageLeft, cageTop, cageW, cageH);
    cg.lineStyle(4, 0x7c8ca8, 0.9);
    cg.lineBetween(cageLeft + cageW * 0.5, cageTop, cageLeft + cageW * 0.5, cageBottom);
  } else if (bout.cageGraphics) {
    bout.cageGraphics.clear();
  }
}

export function layoutArena(bout: ArenaBout): void {
  const w = bout.scale.width;
  const h = bout.scale.height;

  const { measuredBottomReserve, visibleH, topHudSafeY } = measureHud(w, h);
  bout.lastTopHudSafeY = topHudSafeY;

  layoutBrawlArt(bout, w, visibleH);
  bout.backArt
    ?.setVisible(!bout.match.areaMatchType)
    .setPosition(w / 2, h / 2)
    .setScale(Math.max(w / 2048, h / 1024) * 1.05);

  const floorView = bout.outside.size > 0;
  const inside = ARENA_RING_BOUNDS[bout.match.bgKey] ?? ARENA_RING_BOUNDS.arena_indie;
  const bounds = floorView ? { ...inside, ...RINGSIDE_BOUNDS } : inside;
  if (!bout.match.areaMatchType)
    for (const part of [bout.backRopes, bout.nearPosts, bout.ropesImage, bout.frontRopes]) part?.setVisible(!floorView);
  bout.stage.showReferee(!isBrawl(bout.match) && !floorView);
  let bgLeft = 0;
  let bgTop = 0;
  let bgW = w;
  let bgH = h;
  let backdrop: { src: string; left: number; top: number; width: number; height: number } | undefined;

  if (bout.bgImage && !bout.match.areaMatchType) {
    // Fill only the space above the command panel, so the painted mat is never hidden behind it
    const artBottom = measuredBottomReserve > 0 ? h - measuredBottomReserve + 24 : visibleH;
    // Whole ring in view: full width, or less when the ropes would slide up under the health bars.
    // Upright phones have height to spare, so the ring runs off the sides to make the men bigger.
    const fill = portraitRingZoom(bout, w, h, floorView);
    const s = Math.min(
      (w * fill) / bout.bgImage.width,
      (artBottom - topHudSafeY) / (bout.bgImage.height * (1 - RING_ART_TOP))
    );
    bgW = bout.bgImage.width * s;
    bgH = bout.bgImage.height * s;
    const centerY = artBottom - bgH / 2;
    bout.bgImage.setScale(s).setPosition(w / 2, centerY);
    bout.ropesImage?.setScale(s).setPosition(w / 2, centerY);
    bout.frontRopes?.setScale(s).setPosition(w / 2, centerY);
    bout.backRopes?.setScale(s).setPosition(w / 2, centerY);
    bout.nearPosts?.setScale(s).setPosition(w / 2, centerY);
    bgLeft = w / 2 - bgW / 2;
    bgTop = centerY - bgH / 2;
    backdrop = { src: RING_ART.base.file, left: bgLeft, top: bgTop, width: bgW, height: bgH };
  }

  const rawMatLeftX = bout.match.areaMatchType ? w * 0.14 : bgLeft + bgW * bounds.matLeft;
  const rawMatRightX = bout.match.areaMatchType ? w * 0.86 : bgLeft + bgW * bounds.matRight;
  const matLeftX = Math.max(8, rawMatLeftX);
  const matRightX = Math.min(w - 8, rawMatRightX);
  const maxMatBottomY = visibleH - 10;
  const matBottomY = Math.min(
    maxMatBottomY,
    bout.match.areaMatchType ? visibleH * 0.9 : bgTop + bgH * bounds.matBottom
  );
  const rawMatTopY = bout.match.areaMatchType ? visibleH * AREA_FLOOR_TOP : bgTop + bgH * bounds.matTop;
  const matTopY = Math.min(matBottomY - 16, rawMatTopY);
  const topRopeScreenY = bout.match.areaMatchType ? visibleH * 0.42 : bgTop + bgH * bounds.topRopeY;

  drawCage(bout, { w, visibleH, topHudSafeY, matLeftX, matRightX, matBottomY, topRopeScreenY, bgH });

  bout.ringBox = { left: matLeftX, right: matRightX, top: matTopY, bottom: matBottomY };
  bout.stage.ring = {
    ...bout.ringBox,
    postLeft: bgLeft + bgW * bounds.postX,
    postRight: bgLeft + bgW * (1 - bounds.postX),
    postY: bgTop + bgH * bounds.postTopY,
    nativeDepth:
      !bout.match.areaMatchType && !floorView
        ? {
            at: (y) => ringFloorDepth((y - bgTop) / bgH),
            floor: (z) => bgTop + ringProjection([0, 0, z])[1] * bgH,
            halfX: RING_MODEL.postX,
            halfZ: RING_MODEL.postZ,
          }
        : undefined,
    interiorAt:
      !bout.match.areaMatchType && !floorView
        ? (y) => {
            const [left, right] = sideRopeSpan((y - bgTop) / bgH);
            return [bgLeft + bgW * left, bgLeft + bgW * right];
          }
        : undefined,
    refereeMetreAt:
      bout.match.bgKey === 'arena_indie' && ordinaryRingSingles(bout, floorView)
        ? (y) => projectedRingMetre((y - bgTop) / bgH, bgW)
        : undefined,
    // where the painted left side rope is for a man standing at this height; the right side mirrors it
    ropeAt:
      bout.match.areaMatchType || floorView
        ? undefined
        : (y: number) => {
            const [backX, backY, frontX, frontY] = bounds.side;
            const down = ((y - bgTop) / bgH - backY) / (frontY - backY);
            return bgLeft + bgW * Math.max(0.04, backX + (frontX - backX) * down);
          },
  };
  bout.stage.view = {
    top: topHudSafeY,
    bottom: visibleH,
    width: w,
    backdrop,
    fitNativeVertical: bout.match.bgKey === 'arena_indie' && ordinaryRingSingles(bout, floorView),
    fitNativePair:
      (bout.match.bgKey === 'arena_indie' && ordinaryRingSingles(bout, floorView)) ||
      portraitRingSingles(bout, w, h, floorView),
  };
  bout.time.delayedCall(0, () => placeFloorProps(bout));

  const floor: Floor = {
    w,
    h,
    visibleH,
    topHudSafeY,
    matLeftX,
    matRightX,
    matTopY,
    matBottomY,
    floorView,
    bounds,
    bgLeft,
    bgTop,
    bgW,
    bgH,
  };
  placeTeam(bout, floor, bout.players, true);
  placeTeam(bout, floor, bout.rivals, false);
  const sizes = [...bout.players, ...bout.rivals].filter((u) => u.activeSlot >= 0 && !u.ko).map((u) => u.visibleHeight);
  if (sizes.length > 0) {
    const typical = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    bout.stage.layoutReferee(typical);
    bout.watcher?.setScale((typical / OPAQUE_WRESTLER_PX) * WRESTLER_SPRITE_UNIT).setPosition(
      w * 0.9,
      // the shop's shelves come further down its picture than the other rooms' walls
      bout.ringBox.top + typical * (bout.match.areaMatchType === 'supermarket_brawl' ? 0.48 : 0.14)
    );
    const [mx, my] = bounds.manager;
    const edge = typical * 0.24;
    // and no nearer a screen edge than his widest pose needs
    const room = typical * CORNER_ROOM;
    // on the ringside painting the managers stand by the barricades
    const managerY = floorView ? matTopY : bgTop + bgH * my;
    bout.ringside.place('player', Math.max(room, floorView ? matLeftX - edge : bgLeft + bgW * mx), managerY, typical);
    bout.ringside.place(
      'rival',
      Math.min(w - room, floorView ? matRightX + edge : bgLeft + bgW * (1 - mx)),
      managerY,
      typical
    );
  }
}

export function layFloorProps(bout: ArenaBout): void {
  bout.floorProps = [];
  const area = bout.match.areaMatchType;
  if (!area) return;
  const names =
    // a supermarket has food, not furniture (owner, December 26)
    area === 'supermarket_brawl'
      ? []
      : area === 'vault_heist'
        ? ['Sledgehammer']
        : area === 'cellblock_brawl'
          ? ['Lead Pipe']
          : ['Trash Can'];
  // against the back wall and out to the sides, clear of where either man starts (one stood on a trash can)
  const spots = [
    [0.1, 0.22],
    [0.9, 0.3],
    [0.5, 0.12],
  ] as const;
  bout.floorProps = names.map((name, i) => ({
    name,
    rx: spots[i][0],
    ry: spots[i][1],
    sprite: bout.add.sprite(0, 0, 'weapons', weaponLook(name).cell).setDepth(6),
  }));
  if (area === 'supermarket_brawl') openAisle(bout);
  placeFloorProps(bout);
  makePropsTappable(bout);
}

export function placeFloorProps(bout: ArenaBout): void {
  const unit = (bout.players[0] ?? bout.rivals[0])?.visibleHeight;
  if (!unit) return;
  placeClerk(bout, unit);
  const box = bout.ringBox;
  for (const p of bout.floorProps) {
    p.sprite
      .setScale(
        p.name.startsWith('food_') ? (FOOD[Number(p.name.slice(5))].size * unit) / 180 : weaponScale(p.name, unit)
      )
      .setPosition(box.left + (box.right - box.left) * p.rx, box.top + (box.bottom - box.top) * p.ry);
  }
}

/** The side ropes on his side bow out where he hits them and spring back. */
export function giveRopes(bout: ArenaBout, x: number): void {
  const ropes = bout.ropesImage;
  const run = ROPE_RUN[bout.match.bgKey];
  if (!ropes?.visible || !run) return;
  const left = x < ropes.x;
  const { width, height } = ropes;
  // the stretch between post and pad on his side; every ring is painted symmetrically
  const from = (left ? run[0] : 1 - run[1]) * width;
  const span = (run[1] - run[0]) * width;
  const copy = (cropX: number, cropW: number) =>
    bout.add
      .image(ropes.x, ropes.y, ropes.texture.key)
      .setScale(ropes.scaleX, ropes.scaleY)
      .setDepth(ropes.depth)
      .setCrop(cropX, 0, cropW, height);
  const still = [copy(0, from), copy(from + span, width - from - span)];
  const reach = (bout.stage.ring.right - bout.stage.ring.left) * 0.045 * (left ? -1 : 1);
  // each slat overlaps its neighbours by as far as they can part, or the rope breaks into dashes
  const lap = (Math.abs(reach / ropes.scaleX) * Math.PI) / ROPE_SLATS + 1;
  const slats = Array.from({ length: ROPE_SLATS }, (_, i) =>
    copy(from + (i * span) / ROPE_SLATS - lap, span / ROPE_SLATS + lap * 2)
  );
  ropes.setVisible(false);
  sound.playSfx('sfx_hit');
  bout.tweens.addCounter({
    from: 0,
    to: 1,
    duration: ROPE_GIVE_MS * 2,
    onUpdate: (tween) => {
      const t = tween.getValue() ?? 0;
      // out, back past straight, and again smaller each time
      const swing = Math.sin(t * Math.PI * 3) * (1 - t);
      slats.forEach((slat, i) => (slat.x = ropes.x + reach * swing * Math.sin((Math.PI * (i + 0.5)) / ROPE_SLATS)));
    },
    onComplete: () => {
      [...still, ...slats].forEach((part) => part.destroy());
      ropes.setVisible(bout.outside.size === 0);
    },
  });
}

/** The near ropes go faint while a move plays, so they do not cut across the men doing it. */
export function clearTheRopes(bout: ArenaBout): void {
  const ropes = bout.frontRopes;
  if (ropes) ropes.setAlpha(Phaser.Math.Linear(ropes.alpha, nearRopeOpacity(bout.stage.playing, bout.phase), 0.15));
}
