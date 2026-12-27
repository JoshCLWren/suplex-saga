// The place the bout is fought in: its paintings, ropes, cage, props, and fitting it all to the screen.
import { solesY } from '../shadow';
import { weaponLook, weaponScale } from '../../systems/weaponArt';
import Phaser from 'phaser';
import { isBrawl } from '../../systems/matchRules';
import { STAFF } from '../../data/roster';
import { sound } from '../../systems/audio';
import { ensureWrestlerTexture, WRESTLER_SPRITE_UNIT } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import { FOOD } from '../../systems/food';
import { ROPE_GIVE_MS } from '../MoveStage';
import type { CombatUnit } from './types';
import { APRON_DEPTH, BRAWL_ART } from './tuning';
import { applyUnitFacing, restingSpot, setIdleExpression } from './posing';
import { usesApron } from './boutRules';
import type { BoutRulesBout } from './boutRules';
import type { PosingBout } from './posing';
import type { BattleScene } from '../BattleScene';

/** Where each ring's side ropes run, as fractions of the painting, left side. */
const ROPE_RUN: Record<string, readonly [number, number]> = { arena_indie: [0, 0.152], arena_warehouse: [0.135, 0.245], arena_stadium: [0.12, 0.258] };
const ROPE_SLATS = 48;
// 'apron' is where partners wait on the left side, front man first. The manager stands at the near end.
// 'man' is how tall a wrestler stands in each painting, so the top rope comes up to his chest
/** How far down the screen the floor starts in a fight outside a ring. */
const AREA_FLOOR_TOP = 0.62;
const ARENA_RING_BOUNDS: Record<
  string,
  { matLeft: number; matRight: number; matTop: number; matBottom: number; topRopeY: number; postX: number; postTopY: number; man: number; apron: [number, number][]; manager: [number, number]; side: readonly [backX: number, backY: number, frontX: number, frontY: number] }
> = {
  arena_indie: { matLeft: 0.19, matRight: 0.81, matTop: 0.76, matBottom: 0.93, topRopeY: 0.478, postX: 0.145, postTopY: 0.45, man: 0.41, apron: [[0.055, 0.73], [0.112, 0.69]], manager: [0.05, 0.735], side: [0.15, 0.67, 0, 0.807] },
  arena_warehouse: { matLeft: 0.19, matRight: 0.81, matTop: 0.75, matBottom: 0.85, topRopeY: 0.57, postX: 0.237, postTopY: 0.555, man: 0.36, apron: [[0.155, 0.765], [0.207, 0.722]], manager: [0.103, 0.812], side: [0.237, 0.716, 0.08, 0.86] },
  arena_stadium: { matLeft: 0.19, matRight: 0.81, matTop: 0.73, matBottom: 0.86, topRopeY: 0.575, postX: 0.27, postTopY: 0.52, man: 0.35, apron: [[0.178, 0.745], [0.214, 0.718]], manager: [0.137, 0.785], side: [0.176, 0.69, 0.055, 0.88] },
};
// Layout works in the original 118px-tall wrestler; WRESTLER_SPRITE_UNIT converts to painted frames
const OPAQUE_WRESTLER_PX = 118;
/** On the ringside paintings: where the floor is, and where a man still in the ring stands behind the ropes. */
const RINGSIDE_BOUNDS = { matLeft: 0.17, matRight: 0.83, matTop: 0.77, matBottom: 0.92, mat: 0.478 } as const;
const PORTRAIT_RING_ZOOM = 1.45;
// The painted rings start this far down their pictures; everything above is rafters and lights
const RING_ART_TOP = 0.36;

/** All this module may touch of the scene. */
export type ArenaBout = Pick<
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
  >
  & BoutRulesBout
  & PosingBout;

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

export function addWatcher(bout: ArenaBout): void {
  bout.watcher = undefined;
  const area = bout.match.areaMatchType;
  const inCharge =
    area === 'cellblock_brawl' ? [STAFF.officer, STAFF.captain]
    : area === 'vault_heist' ? [STAFF.banker]
    : area === 'supermarket_brawl' ? [STAFF.grocer]
    : [];
  const fighting = new Set(bout.match.rivals.map((r) => r.spriteKey));
  const man = inCharge.find((m) => !fighting.has(m.spriteKey));
  if (!man) return;
  ensureWrestlerTexture(bout.phaserScene, man.spriteKey, man.appearance, undefined, true, false);
  bout.watcher = bout.add.sprite(0, 0, man.spriteKey, POSE.STAND).setOrigin(0.5, 1).setFlipX(true).setDepth(1);
}

export function layoutArena(bout: ArenaBout): void {
  const w = bout.scale.width;
  const h = bout.scale.height;

  const isPortraitPhone = w <= 780 && h > w;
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
  bout.lastTopHudSafeY = topHudSafeY;

  layoutBrawlArt(bout, w, visibleH);
  bout.backArt
    ?.setVisible(!bout.match.areaMatchType)
    .setPosition(w / 2, h / 2)
    .setScale(Math.max(w / 2048, h / 1024) * 1.05);

  const floorView = bout.outside.size > 0;
  const inside = ARENA_RING_BOUNDS[bout.match.bgKey] ?? ARENA_RING_BOUNDS.arena_indie;
  const bounds = floorView ? { ...inside, ...RINGSIDE_BOUNDS } : inside;
  if (bout.bgImage && !bout.match.areaMatchType) {
    const art = floorView ? bout.match.bgKey.replace('arena_', 'ringside_') : bout.match.bgKey;
    if (bout.bgImage.texture.key !== art) bout.bgImage.setTexture(art);
    for (const part of [bout.backRopes, bout.nearPosts, bout.ropesImage, bout.frontRopes]) part?.setVisible(!floorView);
  }
  bout.stage.showReferee(!isBrawl(bout.match) && !floorView);
  let bgLeft = 0;
  let bgTop = 0;
  let bgW = w;
  let bgH = h;

  if (bout.bgImage && !bout.match.areaMatchType) {
    // Fill only the space above the command panel, so the painted mat is never hidden behind it
    const artBottom = measuredBottomReserve > 0 ? h - measuredBottomReserve + 24 : visibleH;
    // Whole ring in view: full width, or less when the ropes would slide up under the health bars.
    // Upright phones have height to spare, so the ring runs off the sides to make the men bigger.
    const fill = isPortraitPhone ? PORTRAIT_RING_ZOOM : 1;
    const s = Math.min((w * fill) / bout.bgImage.width, (artBottom - topHudSafeY) / (bout.bgImage.height * (1 - RING_ART_TOP)));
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
  }

  const rawMatLeftX = bout.match.areaMatchType ? w * 0.14 : bgLeft + bgW * bounds.matLeft;
  const rawMatRightX = bout.match.areaMatchType ? w * 0.86 : bgLeft + bgW * bounds.matRight;
  const matLeftX = Math.max(8, rawMatLeftX);
  const matRightX = Math.min(w - 8, rawMatRightX);
  const matW = matRightX - matLeftX;
  const maxMatBottomY = visibleH - 10;
  const matBottomY = Math.min(maxMatBottomY, bout.match.areaMatchType ? visibleH * 0.9 : bgTop + bgH * bounds.matBottom);
  const rawMatTopY = bout.match.areaMatchType ? visibleH * AREA_FLOOR_TOP : bgTop + bgH * bounds.matTop;
  const matTopY = Math.min(matBottomY - 16, rawMatTopY);
  const topRopeScreenY = bout.match.areaMatchType ? visibleH * 0.42 : bgTop + bgH * bounds.topRopeY;
  const matH = matBottomY - matTopY;
  const matMidY = (matTopY + matBottomY) * 0.5;

  // Steel Cage surround when in a Steel Cage stipulation match (from clamped values)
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

  bout.ringBox = { left: matLeftX, right: matRightX, top: matTopY, bottom: matBottomY };
  bout.stage.ring = {
    ...bout.ringBox,
    postLeft: bgLeft + bgW * bounds.postX,
    postRight: bgLeft + bgW * (1 - bounds.postX),
    postY: bgTop + bgH * bounds.postTopY,
    // where the painted left side rope is for a man standing at this height; the right side mirrors it
    ropeAt: bout.match.areaMatchType || floorView
      ? undefined
      : (y: number) => {
          const [backX, backY, frontX, frontY] = bounds.side;
          const down = ((y - bgTop) / bgH - backY) / (frontY - backY);
          return bgLeft + bgW * Math.max(0.04, backX + (frontX - backX) * down);
        },
  };
  bout.stage.view = { top: topHudSafeY, bottom: visibleH, width: w };
  bout.time.delayedCall(0, () => placeFloorProps(bout));

  const placeTeam = (units: CombatUnit[], isPlayer: boolean) => {
    // A man already on the mat keeps his spot, so nobody slides when his partner steps in
    const activeUnits = units
      .filter((u) => u.activeSlot >= 0 && !u.ko)
      .sort((a, b) => Number(a.onApron) - Number(b.onApron) || (usesApron(bout) ? Number(a.stance === 'up') - Number(b.stance === 'up') : 0));
    const benchUnits = units.filter((u) => u.activeSlot < 0 && !u.ko);
    const inRing = activeUnits.filter((u) => !u.onApron).length;
    const count = usesApron(bout) ? 1 : Math.max(1, activeUnits.length);

    activeUnits.forEach((u, activeIdx) => {
      const slot = activeIdx;
      // Short landscape phones: stand wider apart so the turn banner fits between the heads
      const inset = matW * (h < 500 ? 0.24 : 0.31);
      let xPos = isPlayer ? matLeftX + inset : matRightX - inset;
      let yPos = matMidY + matH * 0.14;

      // On short landscape phones the front men stay clear of the message box in the middle
      const short = h < 500;
      if (count === 2) {
        const across = short ? 0.08 + slot * 0.12 : 0.16 + slot * 0.16;
        xPos = isPlayer
          ? matLeftX + matW * across
          : matRightX - matW * across;
        yPos = matTopY + matH * (0.20 + slot * 0.68);
      } else if (count >= 3) {
        const across = short ? 0.04 + slot * 0.08 : 0.12 + slot * 0.12;
        xPos = isPlayer
          ? matLeftX + matW * across
          : matRightX - matW * across;
        yPos = matTopY + matH * (0.12 + slot * 0.40);
      }

      if (!u.onApron && usesApron(bout) && slot > 0) {
        // In front of his fallen partner, or behind him when there is a third man
        xPos += (isPlayer ? 1 : -1) * matW * (slot === 1 ? 0.05 : -0.1);
        yPos = slot === 1 ? matBottomY : matTopY;
      }

      // Clamp vertical feet inside [matTopY, matBottomY]
      yPos = Phaser.Math.Clamp(yPos, matTopY, matBottomY);
      // seen from the floor, the man who stayed in the ring stands up on the mat behind
      const upInTheRing = floorView && !bout.outside.has(u.uid);
      if (upInTheRing) yPos = bgTop + bgH * RINGSIDE_BOUNDS.mat;
      // In a battle royal nobody has a corner to go back to: he stays where the last exchange left him
      if (bout.brawl && bout.totalTurns > 0 && u.sprite?.visible) {
        xPos = Phaser.Math.Clamp(u.sprite.x, matLeftX, matRightX);
        yPos = Phaser.Math.Clamp(u.sprite.y, matTopY, matBottomY);
      }
      if (u.onApron) {
        const [ax, ay] = bounds.apron[Math.min(slot - inRing, bounds.apron.length - 1)] ?? bounds.apron[0];
        xPos = bgLeft + bgW * (isPlayer ? ax : 1 - ax);
        yPos = bgTop + bgH * ay;
      }

      const maxHeadroom = Math.max(60, yPos - topHudSafeY);
      const widthBudget = (matW / (count >= 3 ? 380 : count === 2 ? 330 : 290)) * OPAQUE_WRESTLER_PX;
      const paintedMan = bout.match.areaMatchType ? visibleH * 0.62 : bgH * bounds.man;
      const desiredVisibleH = Math.min(maxHeadroom, Math.min(paintedMan, widthBudget) * (u.heightScale ?? 1.0));
      const unitScale = Phaser.Math.Clamp(desiredVisibleH / OPAQUE_WRESTLER_PX, 0.4, 2.8);

      // Keep full sprite width strictly on-screen (opaque torso/arms span ~72px * scale)
      const halfSpriteW = Math.ceil(36 * unitScale) + 4;
      xPos = Phaser.Math.Clamp(xPos, halfSpriteW, Math.max(halfSpriteW, w - halfSpriteW));

      // Mid-move the ring may still be re-fitted (rotating the phone). Carry everyone along with it.
      if (bout.phase === 'animating' && u.sprite && u.homeY > 0) {
        u.sprite.x += xPos - u.homeX;
        u.sprite.y += yPos - u.homeY;
      }
      u.homeX = xPos;
      u.homeY = yPos;
      u.unitScale = unitScale;
      u.visibleHeight = unitScale * OPAQUE_WRESTLER_PX;

      if (u.sprite && u.shadow) {
        applyUnitFacing(u);
        u.sprite.setVisible(true).setAlpha(1).setScale(unitScale * WRESTLER_SPRITE_UNIT);
        // The painted apron spot is where a waiting man's soles go, not the empty foot of his picture
        if (u.onApron) u.homeY = yPos + (yPos - solesY(u.sprite, yPos));
        if (bout.phase !== 'animating') {
          setIdleExpression(u);
          const rest = restingSpot(bout, u);
          u.sprite.setPosition(rest.x, rest.y).setAngle(0);
          u.shadow.setPosition(u.homeX, solesY(u.sprite, u.homeY));
        }
        u.shadow.setVisible(!upInTheRing).setScale(unitScale * 0.55);
        u.sprite.setDepth(u.onApron ? APRON_DEPTH + activeUnits.length - slot : 25 + Math.round(u.homeY));
        u.shadow.setDepth(20 + Math.round(u.homeY));
      }
    });

    // Gauntlet men wait backstage. In a battle royal they are all in here, fighting each other.
    if (bout.brawl && !isPlayer) placeBrawlers(bout, benchUnits);
    else benchUnits.forEach((u) => {
      u.sprite?.setVisible(false);
      u.shadow?.setVisible(false);
    });

    units
      .filter((u) => u.ko)
      .forEach((u) => {
        u.sprite?.setVisible(false);
        u.shadow?.setVisible(false);
      });
  };

  placeTeam(bout.players, true);
  placeTeam(bout.rivals, false);
  const sizes = [...bout.players, ...bout.rivals].filter((u) => u.activeSlot >= 0 && !u.ko).map((u) => u.visibleHeight);
  if (sizes.length > 0) {
    const typical = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    bout.stage.layoutReferee(typical);
    bout.watcher
      ?.setScale((typical / OPAQUE_WRESTLER_PX) * WRESTLER_SPRITE_UNIT)
      .setPosition(
        w * 0.9,
        // the shop's shelves come further down its picture than the other rooms' walls
        bout.ringBox.top + typical * (bout.match.areaMatchType === 'supermarket_brawl' ? 0.48 : 0.14)
      );
    const [mx, my] = bounds.manager;
    const edge = typical * 0.24;
    // on the ringside painting the managers stand by the barricades
    const managerY = floorView ? matTopY : bgTop + bgH * my;
    bout.ringside.place('player', Math.max(edge, floorView ? matLeftX - edge : bgLeft + bgW * mx), managerY, typical);
    bout.ringside.place('rival', Math.min(w - edge, floorView ? matRightX + edge : bgLeft + bgW * (1 - mx)), managerY, typical);
  }
}

export function placeBrawlers(bout: ArenaBout, men: CombatUnit[]): void {
  const typical = bout.players[0]?.unitScale ?? 1;
  for (const m of men) {
    m.unitScale = typical * (m.heightScale / (bout.players[0]?.heightScale || 1));
    m.visibleHeight = m.unitScale * OPAQUE_WRESTLER_PX;
    m.sprite?.setScale(m.unitScale * WRESTLER_SPRITE_UNIT);
    m.shadow?.setScale(m.unitScale * 0.55);
  }
  bout.brawl?.arrange(men, bout.ringBox);
}

export function layFloorProps(bout: ArenaBout): void {
  bout.floorProps = [];
  const area = bout.match.areaMatchType;
  if (!area) return;
  const names =
    // a supermarket has food, not furniture (owner, December 26)
    area === 'supermarket_brawl' ? []
    : area === 'vault_heist' ? ['Sledgehammer']
    : area === 'cellblock_brawl' ? ['Lead Pipe']
    : ['Trash Can'];
  // against the back wall and out to the sides, clear of where either man starts (one stood on a trash can)
  const spots = [[0.1, 0.22], [0.9, 0.3], [0.5, 0.12]] as const;
  bout.floorProps = names.map((name, i) => ({
    name,
    rx: spots[i][0],
    ry: spots[i][1],
    sprite: bout.add.sprite(0, 0, 'weapons', weaponLook(name).cell).setDepth(6),
  }));
  if (area === 'supermarket_brawl') {
    // spilled off the shelves before anybody has thrown a thing
    for (const [cell, rx, ry] of [[0, 0.1, 0.16], [3, 0.66, 0.06], [7, 0.93, 0.3], [5, 0.4, 0.12]]) {
      bout.floorProps.push({ name: `food_${cell}`, rx, ry, sprite: bout.add.sprite(0, 0, 'food', cell).setDepth(6) });
    }
  }
  placeFloorProps(bout);
}

export function placeFloorProps(bout: ArenaBout): void {
  const unit = (bout.players[0] ?? bout.rivals[0])?.visibleHeight;
  if (!unit) return;
  const box = bout.ringBox;
  for (const p of bout.floorProps) {
    p.sprite
      .setScale(p.name.startsWith('food_') ? (FOOD[Number(p.name.slice(5))].size * unit) / 180 : weaponScale(p.name, unit))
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
    bout.add.image(ropes.x, ropes.y, ropes.texture.key).setScale(ropes.scaleX, ropes.scaleY).setDepth(ropes.depth).setCrop(cropX, 0, cropW, height);
  const still = [copy(0, from), copy(from + span, width - from - span)];
  const reach = (bout.stage.ring.right - bout.stage.ring.left) * 0.045 * (left ? -1 : 1);
  // each slat overlaps its neighbours by as far as they can part, or the rope breaks into dashes
  const lap = (Math.abs(reach / ropes.scaleX) * Math.PI) / ROPE_SLATS + 1;
  const slats = Array.from({ length: ROPE_SLATS }, (_, i) => copy(from + (i * span) / ROPE_SLATS - lap, span / ROPE_SLATS + lap * 2));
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
  if (ropes) ropes.setAlpha(Phaser.Math.Linear(ropes.alpha, bout.stage.playing ? 0.2 : 1, 0.15));
}
