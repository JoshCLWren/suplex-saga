// What the player is told: the snapshot the HTML overlay draws, and the arrows over the men.
import { postMatchMenu, postMatchResult } from './postMatchPhase';
import { practiceDetails } from './practiceBout';
import { warmGroundedOptions } from './groundedSpace';
import { actionNotice } from './actionFeedback';
import { countLimit } from '../../systems/ringside';
import type { BattleUISnapshot } from './types';
import { bodyX } from './unitRules';
import { getBestUnlockedTeamMoveForUnit } from './boutRules';
import type { BoutRulesBout } from './boutRules';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type HudBout = Pick<
  BattleScene,
  | 'activeUnitUid'
  | 'add'
  | 'aimedAt'
  | 'bankTurnsLeft'
  | 'crowdHype'
  | 'exchange'
  | 'finishCall'
  | 'game'
  | 'getUnit'
  | 'matchToken'
  | 'logText'
  | 'loadingFighters'
  | 'matchStarting'
  | 'graphicsInterrupted'
  | 'phase'
  | 'ringCount'
  | 'targetArrow'
  | 'time'
  | 'stage'
  | 'hold'
  | 'scene'
  | 'turnArrow'
> &
  BoutRulesBout;

const warming = new WeakSet<object>();

export function emitSnapshot(bout: HudBout, result?: BattleUISnapshot['result']): void {
  const activeUnit = bout.getUnit(bout.activeUnitUid);
  const unlockedTeamMove = activeUnit?.team === 'player' ? getBestUnlockedTeamMoveForUnit(bout, activeUnit) : null;

  let areaMechanicStatus: string | undefined;
  if (bout.outside.size > 0) {
    const limit = countLimit(bout.match);
    areaMechanicStatus = limit === null ? 'RINGSIDE' : `COUNT ${bout.ringCount}/${limit}`;
  } else if (bout.match.areaMatchType === 'vault_heist') {
    areaMechanicStatus = bout.bankTurnsLeft > 0 ? `LOCKDOWN IN ${bout.bankTurnsLeft}` : 'LOCKDOWN!';
  }

  const snap: BattleUISnapshot = {
    match: bout.match,
    practice: practiceDetails(bout),
    phase: bout.phase,
    loadingFighters: bout.loadingFighters,
    matchStarting: bout.matchStarting,
    graphicsInterrupted: bout.graphicsInterrupted,
    finishCall: bout.finishCall,
    exchange: bout.exchange,
    activeUnitUid: bout.activeUnitUid,
    players: bout.players,
    rivals: bout.rivals,
    crowdHype: bout.crowdHype,
    logText: bout.logText,
    actionNotice: bout.phase === 'player_menu' || bout.phase === 'intro' ? actionNotice(bout) : undefined,
    gauntletEliminations: bout.rivals.filter((r) => r.ko).length,
    gauntletTotal: bout.match.isGauntlet ? bout.rivals.length : 0,
    areaMechanicStatus,
    bankTurnsLeft: bout.match.areaMatchType === 'vault_heist' ? bout.bankTurnsLeft : undefined,
    unlockedTeamMove,
    postMatchChoices: postMatchMenu(bout),
    result: result ?? postMatchResult(bout),
  };
  bout.game.events.emit('battle-ui-update', snap);
  if (
    !bout.match.practice &&
    bout.phase === 'player_menu' &&
    activeUnit?.team === 'player' &&
    !bout.hold &&
    !warming.has(bout)
  ) {
    const targets = bout.rivals.filter((u) => !u.ko && u.activeSlot >= 0);
    if (targets.length === 1) {
      const pending = warmGroundedOptions(bout, activeUnit, targets[0]);
      if (pending) {
        warming.add(bout);
        void pending.then(() => {
          warming.delete(bout);
          if (bout.phase === 'player_menu' && bout.activeUnitUid === activeUnit.uid && bout.scene?.isActive() !== false)
            emitSnapshot(bout);
        });
      }
    }
  }
}

/** Points at whoever you are controlling, so nobody has to read a label to find him. */
export function trackTurnArrow(bout: HudBout): void {
  const u = bout.phase === 'player_menu' ? bout.getUnit(bout.activeUnitUid) : undefined;
  if (!u?.sprite || u.team !== 'player') {
    bout.turnArrow?.setVisible(false);
    bout.targetArrow?.setVisible(false);
    return;
  }
  if (!bout.turnArrow?.active) {
    bout.turnArrow = bout.add.triangle(0, 0, 0, 0, 20, 0, 10, 13, 0xffd447).setStrokeStyle(2, 0x0b1024).setDepth(1100);
  }
  const bob = Math.sin(bout.time.now / 170) * 3;
  const foe = bout.getUnit(bout.aimedAt);
  if (!bout.targetArrow?.active) {
    bout.targetArrow = bout.add
      .triangle(0, 0, 0, 0, 20, 0, 10, 13, 0xff4757)
      .setStrokeStyle(2, 0x0b1024)
      .setDepth(1100);
  }
  bout.targetArrow
    .setVisible(Boolean(foe?.sprite && !foe.ko))
    .setPosition(
      foe ? bodyX(foe) : 0,
      foe?.sprite ? foe.sprite.y - foe.visibleHeight * (foe.stance === 'down' ? 0.45 : 1.05) - 8 : 0
    );
  bout.turnArrow.setVisible(true).setPosition(u.sprite.x, u.sprite.y - u.visibleHeight * 1.05 - 8 + bob);
}
