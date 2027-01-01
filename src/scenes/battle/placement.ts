// Where each man stands, and how big, once the floor has been fitted to the screen.
import Phaser from 'phaser';
import { solesY } from '../shadow';
import { wrestlerTextureReady, wrestlerSpriteUnit } from '../../systems/characterRenderer';
import type { CombatUnit } from './types';
import { APRON_DEPTH } from './tuning';
import { OPAQUE_WRESTLER_PX, RINGSIDE_BOUNDS, type RingBounds } from './ringGeometry';
import { applyUnitFacing, restingSpot, setIdleExpression } from './posing';
import type { PosingBout } from './posing';
import { usesApron } from './boutRules';
import { ordinaryRingSingles, portraitRingSingles, wrestlerWidthDivisor } from './phoneComposition';
import { modelPlacementScale } from './modelPlacementScale';
import type { BoutRulesBout } from './boutRules';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type PlacementBout = Pick<BattleScene, 'brawl' | 'phase' | 'players' | 'ringBox'> & BoutRulesBout & PosingBout;

/** The floor as it has just been fitted to the screen. */
export interface Floor {
  w: number;
  h: number;
  visibleH: number;
  topHudSafeY: number;
  matLeftX: number;
  matRightX: number;
  matTopY: number;
  matBottomY: number;
  /** The camera is out on the floor, looking back at the ring. */
  floorView: boolean;
  bounds: RingBounds;
  bgLeft: number;
  bgTop: number;
  bgW: number;
  bgH: number;
}

export function placeTeam(bout: PlacementBout, floor: Floor, units: CombatUnit[], isPlayer: boolean): void {
  const {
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
  } = floor;
  const matW = matRightX - matLeftX;
  const matH = matBottomY - matTopY;
  const matMidY = (matTopY + matBottomY) * 0.5;
  // A man already on the mat keeps his spot, so nobody slides when his partner steps in
  const activeUnits = units
    .filter((u) => u.activeSlot >= 0 && !u.ko)
    .sort(
      (a, b) =>
        Number(a.onApron) - Number(b.onApron) ||
        (usesApron(bout) ? Number(a.stance === 'up') - Number(b.stance === 'up') : 0)
    );
  const benchUnits = units.filter((u) => u.activeSlot < 0 && !u.ko);
  const inRing = activeUnits.filter((u) => !u.onApron).length;
  const count = usesApron(bout) ? 1 : Math.max(1, activeUnits.length);
  const portraitSingles = portraitRingSingles(bout, w, h, floorView);
  const continuous = bout.match.bgKey === 'arena_indie' && ordinaryRingSingles(bout, floorView);
  const modelScale = activeUnits.some((u) => u.appearance?.model) ? modelPlacementScale(bout, floor) : undefined;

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
      xPos = isPlayer ? matLeftX + matW * across : matRightX - matW * across;
      yPos = matTopY + matH * (0.2 + slot * 0.68);
    } else if (count >= 3) {
      const across = short ? 0.04 + slot * 0.08 : 0.12 + slot * 0.12;
      xPos = isPlayer ? matLeftX + matW * across : matRightX - matW * across;
      yPos = matTopY + matH * (0.12 + slot * 0.4);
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
    const stays = Boolean(bout.brawl && bout.phase !== 'intro' && u.sprite?.visible);
    if (stays && u.sprite) {
      xPos = Phaser.Math.Clamp(u.sprite.x, matLeftX, matRightX);
      yPos = Phaser.Math.Clamp(u.sprite.y, matTopY, matBottomY);
    }
    if (u.onApron) {
      const [ax, ay] = bounds.apron[Math.min(slot - inRing, bounds.apron.length - 1)] ?? bounds.apron[0];
      xPos = bgLeft + bgW * (isPlayer ? ax : 1 - ax);
      yPos = bgTop + bgH * ay;
    }

    const maxHeadroom = Math.max(60, yPos - topHudSafeY);
    const widthBudget = (matW / wrestlerWidthDivisor(count, portraitSingles)) * OPAQUE_WRESTLER_PX;
    const paintedMan = bout.match.areaMatchType ? visibleH * 0.62 : bgH * bounds.man;
    const desiredVisibleH = Math.min(maxHeadroom, Math.min(paintedMan, widthBudget) * (u.heightScale ?? 1.0));
    const unitScale =
      u.appearance?.model && modelScale !== undefined
        ? modelScale
        : Phaser.Math.Clamp(desiredVisibleH / OPAQUE_WRESTLER_PX, 0.4, 2.8);

    // Keep full sprite width strictly on-screen (opaque torso/arms span ~72px * scale)
    const halfSpriteW = Math.ceil(36 * unitScale) + 4;
    xPos = Phaser.Math.Clamp(xPos, halfSpriteW, Math.max(halfSpriteW, w - halfSpriteW));

    const preserve = continuous && u.spatialContinuity && bout.phase !== 'intro' && u.sprite && u.homeY > 0;
    // Project the same local metre offset from the spawn anchors, rather than going back
    // to them whenever a menu is redrawn. The native pair has its own equivalent reflow.
    if (preserve && u.sprite) {
      const ratio = unitScale / u.unitScale;
      const previousCentre = u.continuityCentreX ?? u.homeX;
      u.sprite.setPosition(w / 2 + (u.sprite.x - previousCentre) * ratio, yPos + (u.sprite.y - u.homeY) * ratio);
      if (u.lieX) u.lieX = w / 2 + (u.lieX - previousCentre) * ratio;
    }
    u.spatialContinuity = continuous;
    u.continuityCentreX = continuous ? w / 2 : undefined;
    // Mid-move the ring may still be re-fitted (rotating the phone). Carry everyone along with it.
    // A man who stays is already where he is: carrying him too would move him on by as far as he has gone.
    if (!preserve && bout.phase === 'animating' && !stays && u.sprite && u.homeY > 0) {
      u.sprite.x += xPos - u.homeX;
      u.sprite.y += yPos - u.homeY;
    }
    u.homeX = xPos;
    u.homeY = yPos;
    u.unitScale = unitScale;
    u.visibleHeight = unitScale * OPAQUE_WRESTLER_PX;

    if (u.sprite && u.shadow) {
      const ready = wrestlerTextureReady(u.spriteKey);
      const represented = bout.stage.representsUnit(u);
      if (!preserve) applyUnitFacing(u, true);
      u.sprite
        .setVisible(ready && !represented)
        .setAlpha(1)
        .setScale(unitScale * wrestlerSpriteUnit(u.spriteKey));
      // The painted apron spot is where a waiting man's soles go, not the empty foot of his picture
      if (u.onApron) u.homeY = yPos + (yPos - solesY(u.sprite, yPos));
      if (bout.phase !== 'animating' && !represented) {
        setIdleExpression(u);
        if (!preserve || u.stance === 'top' || u.climbing) {
          const rest =
            continuous && !preserve && u.stance !== 'top' && !u.climbing
              ? { x: u.homeX, y: u.homeY }
              : restingSpot(bout, u);
          u.sprite.setPosition(rest.x, rest.y).setAngle(0);
        }
        u.shadow.setPosition(u.sprite.x, solesY(u.sprite, preserve && u.stance !== 'top' ? u.sprite.y : u.homeY));
      }
      u.shadow.setVisible(ready && !upInTheRing).setScale(unitScale * 0.55);
      const depthY = preserve && u.stance !== 'top' && !u.climbing ? u.sprite.y : u.homeY;
      u.sprite.setDepth(u.onApron ? APRON_DEPTH + activeUnits.length - slot : 25 + Math.round(depthY));
      u.shadow.setDepth(20 + Math.round(depthY));
    }
  });

  // Gauntlet men wait backstage. In a battle royal they are all in here, fighting each other.
  if (bout.brawl && !isPlayer) placeBrawlers(bout, benchUnits);
  else
    benchUnits.forEach((u) => {
      u.sprite?.setVisible(false);
      u.shadow?.setVisible(false);
    });

  units
    .filter((u) => u.ko)
    .forEach((u) => {
      u.sprite?.setVisible(false);
      u.shadow?.setVisible(false);
    });
}

export function placeBrawlers(bout: PlacementBout, men: CombatUnit[]): void {
  const typical = bout.players[0]?.unitScale ?? 1;
  for (const m of men) {
    m.unitScale = m.appearance?.model ? typical : typical * (m.heightScale / (bout.players[0]?.heightScale || 1));
    m.visibleHeight = m.unitScale * OPAQUE_WRESTLER_PX;
    m.sprite?.setScale(m.unitScale * wrestlerSpriteUnit(m.spriteKey));
    m.shadow?.setScale(m.unitScale * 0.55);
  }
  bout.brawl?.arrange(men, bout.ringBox);
}
