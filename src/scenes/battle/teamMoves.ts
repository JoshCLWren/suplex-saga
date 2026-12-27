// Two men on one: double teams and unlocked chemistry moves.
import { softenHit } from '../../systems/matchRules';
import { getStyleEffectiveness } from '../../data/styles';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import type { TeamMoveDef } from '../../types';
import type { CombatUnit } from './types';
import { applyUnitFacing, setIdleExpression } from './posing';
import { flashDamage, showFloatingText, spawnImpactBurst, spawnShockwave } from './effects';
import { landTogether } from './strikes';
import type { EffectsBout } from './effects';
import type { StrikesBout } from './strikes';
import { DOUBLE_TEAM_HIT, TEAM_MOVE_HIT, TAUNT_DAMAGE, HOT_CROWD_DAMAGE, GUARD_DAMAGE, HYPE, MAX_HYPE } from './tuning';

/** All this module may touch of the scene. */
export type TeamMovesBout = EffectsBout & StrikesBout;

export function executeTandemAttack(
  bout: TeamMovesBout,
  attacker: CombatUnit,
  partner: CombatUnit,
  target: CombatUnit
): void {
  const atkSpr = attacker.sprite;
  const partSpr = partner.sprite;
  const tgtSpr = target.sprite;
  bout.stage.focus({ x: target.homeX, y: target.homeY - target.visibleHeight / 2, spread: target.visibleHeight * 1.2 });
  const dmg = softenHit(
    Math.max(
      DOUBLE_TEAM_HIT.floor,
      Math.round(
        ((attacker.grapple + partner.strike * DOUBLE_TEAM_HIT.partnerStrikeShare) * DOUBLE_TEAM_HIT.mult -
          target.def * DOUBLE_TEAM_HIT.defShare) *
          (target.guarding ? DOUBLE_TEAM_HIT.guard : 1)
      )
    ),
    target.maxHp
  );

  const moveLabel = `${attacker.name} & ${partner.name} DOUBLE TEAM SLAM`;
  bout.logText = `${moveLabel}!! ${dmg} DMG!`;
  bout.emitSnapshot();

  if (atkSpr && partSpr && tgtSpr) {
    const partOrigX = partner.homeX;
    const partOrigY = partner.homeY;
    atkSpr.setDepth(520).setFrame(3);
    partSpr.setDepth(522).setFrame(3).setFlipX(true);

    // Both active wrestlers rush target from left & right!
    bout.tweens.add({
      targets: atkSpr,
      x: target.homeX - target.visibleHeight * 0.36,
      y: target.homeY,
      duration: 210,
      ease: 'Quad.easeOut',
    });
    bout.tweens.add({
      targets: partSpr,
      x: target.homeX + target.visibleHeight * 0.36,
      y: target.homeY,
      duration: 230,
      ease: 'Quad.easeOut',
      onComplete: () => {
        tgtSpr.setFrame(POSE.FLAT);
        flashDamage(bout, tgtSpr);
        sound.playSfx('sfx_slam');
        sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
        bout.cameras.main.shake(260, 0.017);
        spawnImpactBurst(bout, target.homeX, target.homeY - 60, 0xffd447, 28);
        spawnShockwave(bout, target.homeX, target.homeY - 12, 0xffd447);

        // Target bounces on mat
        bout.tweens.add({
          targets: tgtSpr,
          y: target.homeY - 12,
          duration: 200,
          yoyo: true,
          onComplete: () => {
            tgtSpr.setAngle(0);
            bout.tweens.add({
              targets: partSpr,
              x: partOrigX,
              y: partOrigY,
              duration: 220,
              onComplete: () => {
                applyUnitFacing(partner);
                setIdleExpression(partner);
              },
            });
            landTogether(bout, attacker, target, 'double team', dmg, HYPE.doubleTeam);
          },
        });
      },
    });
  } else {
    landTogether(bout, attacker, target, 'double team', dmg, HYPE.doubleTeam);
  }
}

/**
 * Synchronized two-wrestler choreography for unlocked Chemistry Team Moves:
 * both the active attacker and the selected partner enter the attack, combine on the target,
 * and return cleanly to their home ring positions.
 */
export function executeTeamMoveAnimation(
  bout: TeamMovesBout,
  attacker: CombatUnit,
  partner: CombatUnit,
  target: CombatUnit,
  move: TeamMoveDef
): void {
  const combinedBase =
    attacker.grapple * TEAM_MOVE_HIT.grappleShare +
    Math.max(partner.strike, partner.grapple) * TEAM_MOVE_HIT.partnerShare;
  let dmg = Math.max(TEAM_MOVE_HIT.floor, combinedBase * move.power - target.def * TEAM_MOVE_HIT.defShare);
  dmg *= TEAM_MOVE_HIT.bonus;

  if (attacker.tauntBuff) {
    dmg *= TAUNT_DAMAGE;
    attacker.tauntBuff = false;
  }
  if (bout.crowdHype >= MAX_HYPE) dmg *= HOT_CROWD_DAMAGE;
  if (target.guarding) dmg *= GUARD_DAMAGE;

  const eff = getStyleEffectiveness([...attacker.styles, ...partner.styles], target.styles);
  const effectiveMult = eff.multiplier === 0 ? TEAM_MOVE_HIT.resistedMult : eff.multiplier;
  const finalDmg = softenHit(
    Math.max(
      TEAM_MOVE_HIT.finalFloor,
      Math.round(dmg * effectiveMult * (TEAM_MOVE_HIT.variance.low + Math.random() * TEAM_MOVE_HIT.variance.spread))
    ),
    target.maxHp
  );

  bout.logText = `${attacker.name} & ${partner.name} hit ${move.name.toUpperCase()}!! ${finalDmg} DMG!`;
  bout.emitSnapshot();

  const atkSpr = attacker.sprite;
  const partSpr = partner.sprite;
  const tgtSpr = target.sprite;
  bout.stage.focus({ x: target.homeX, y: target.homeY - target.visibleHeight / 2, spread: target.visibleHeight * 1.2 });

  if (!atkSpr || !partSpr || !tgtSpr) {
    landTogether(bout, attacker, target, move.name, finalDmg, move.crowdBonus);
    return;
  }

  const dir = attacker.team === 'player' ? 1 : -1;
  const baseDepth = Math.max(atkSpr.depth, partSpr.depth, tgtSpr.depth) + 12;
  const partOrigX = partner.homeX;
  const partOrigY = partner.homeY;
  const isAerialLaunch = move.id.includes('launchpad') || move.id.includes('doomsday') || move.id.includes('spotlight');

  atkSpr.setDepth(baseDepth + 4).setFrame(1);
  partSpr.setDepth(baseDepth + 2).setFrame(1);
  tgtSpr.setDepth(baseDepth);
  showFloatingText(bout, partner.homeX, partner.homeY - 108, 'PARTNER ASSIST!', '#38d9ff');

  // Step 1: Partner rushes in to flank/set up the target while Attacker closes in
  bout.tweens.add({
    targets: partSpr,
    x: target.homeX + dir * target.visibleHeight * 0.32,
    y: target.homeY,
    duration: 185,
    ease: 'Quad.easeOut',
    onStart: () => {
      partSpr.setFlipX(dir > 0);
    },
  });
  bout.tweens.add({
    targets: atkSpr,
    x: target.homeX - dir * target.visibleHeight * 0.32,
    y: isAerialLaunch ? target.homeY - target.visibleHeight * 0.4 : target.homeY,
    duration: 200,
    ease: 'Quad.easeOut',
    onComplete: () => {
      // Step 2: Synchronized tandem hoist / impact!
      atkSpr.setFrame(4);
      partSpr.setFrame(4);
      tgtSpr.setFrame(POSE.FLAT);
      const liftH = Math.round(attacker.visibleHeight * (isAerialLaunch ? 1.1 : 0.95));

      bout.tweens.add({
        targets: tgtSpr,
        y: target.homeY - liftH,
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => {
          // Step 3: Drive target into the mat together!
          bout.tweens.add({
            targets: atkSpr,
            y: target.homeY,
            angle: dir * 16,
            duration: 145,
            ease: 'Cubic.easeIn',
          });
          bout.tweens.add({
            targets: partSpr,
            x: target.homeX + dir * target.visibleHeight * 0.18,
            angle: -dir * 16,
            duration: 145,
            ease: 'Cubic.easeIn',
          });
          bout.tweens.add({
            targets: tgtSpr,
            y: target.homeY,
            duration: 145,
            ease: 'Cubic.easeIn',
            onComplete: () => {
              sound.playSfx('sfx_slam');
              sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
              bout.cameras.main.shake(240, 0.015);
              spawnImpactBurst(bout, target.homeX, target.homeY - 36, 0xffd447, 26);
              spawnImpactBurst(bout, target.homeX, target.homeY - 36, 0x38d9ff, 14);
              spawnShockwave(bout, target.homeX, target.homeY - 8, 0xffd447);
              flashDamage(bout, tgtSpr);

              // Target bounces off mat while partner smoothly returns to home slot
              bout.tweens.add({
                targets: partSpr,
                x: partOrigX,
                y: partOrigY,
                angle: 0,
                duration: 220,
                ease: 'Quad.easeInOut',
                onComplete: () => {
                  partSpr.setAngle(0);
                  applyUnitFacing(partner);
                  setIdleExpression(partner);
                },
              });
              bout.tweens.add({
                targets: tgtSpr,
                y: target.homeY - 10,
                duration: 115,
                yoyo: true,
                hold: 160,
                onComplete: () => {
                  atkSpr.setAngle(0);
                  tgtSpr.setPosition(target.homeX, target.homeY).setAngle(0);
                  setIdleExpression(target);
                  landTogether(bout, attacker, target, move.name, finalDmg, move.crowdBonus);
                },
              });
            },
          });
        },
      });
    },
  });
}
