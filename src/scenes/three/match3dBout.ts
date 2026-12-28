// Connects a BattleScene's singles ring match to the live 3D stage.
import type { BattleScene } from '../BattleScene';
import { MatchStage } from './matchStage';

/** Only a one-on-one ring match gets this 3D stage. Other match types are separate work. */
export function show3DMatch(bout: Pick<BattleScene, 'match' | 'players' | 'rivals'>): boolean {
  return !bout.match.areaMatchType && !bout.match.isSteelCage && bout.players.length === 1 && bout.rivals.length === 1;
}

export function startMatch3D(bout: BattleScene): void {
  if (!show3DMatch(bout)) return;
  const host = document.getElementById('game-container');
  if (!host) throw new Error('3D match host unavailable');
  // The rules still use Phaser's scene/tweens to advance the bout, but this camera renders
  // nothing. No hidden 2D ring, moving sprites or camera shake can bleed into the 3D scene.
  bout.cameras.main.visible = false;
  bout.match3dLoading = true;
  const status = document.createElement('div');
  status.className = 'match-3d-loading';
  status.setAttribute('role', 'status');
  status.style.cssText =
    'position:absolute;inset:0;z-index:2;display:grid;place-content:center;gap:12px;background:#090b16;color:white;text-align:center;';
  status.textContent = 'Setting up the 3D ring…';
  host.append(status);
  bout.events.once('shutdown', () => status.remove());

  void MatchStage.start(host)
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      bout.match3dLoading = false;
      status.remove();
      bout.layoutArena();
      stage.actors?.setManagers([bout.ringside.at('player')?.managerId, bout.ringside.at('rival')?.managerId]);
      const managerAct = bout.ringside.act.bind(bout.ringside);
      bout.ringside.act = (side, act, ms) => {
        managerAct(side, act, ms);
        stage.actors?.managerAct(side === 'player', act);
      };

      const play = bout.stage.play.bind(bout.stage);
      bout.stage.play = async (options, retried) => {
        // The hidden logic stage still delivers the original rule callbacks for damage,
        // rope breaks and holds. The turn cannot advance until the actual 3D animation completes.
        stage.playMove(options.attacker.team === 'player', options.move.id, options.outcome);
        await Promise.all([play(options, retried), stage.whenMoveDone()]);
        window.setTimeout(() => {
          if (!bout.sys.isActive() || bout.match3d !== stage) return;
          stage.finishMove([bout.players[0].stance === 'down', bout.rivals[0].stance === 'down']);
        }, 0);
      };
      const syncTurn = () => {
        window.setTimeout(() => {
          if (!bout.sys.isActive() || bout.match3d !== stage || ['ending', 'victory', 'defeat'].includes(bout.phase))
            return;
          stage.finishMove([bout.players[0].stance === 'down', bout.rivals[0].stance === 'down']);
        }, 0);
      };
      const advance = bout.advanceTurn.bind(bout);
      bout.advanceTurn = () => {
        advance();
        syncTurn();
      };
      const start = bout.startTurns.bind(bout);
      bout.startTurns = () => {
        start();
        syncTurn();
      };
      if (bout.match3dBellRequested) bout.ringBell();
    })
    .catch((error) => {
      console.error('3D match unavailable:', error);
      if (!bout.sys.isActive()) return;
      // No silent return to a different renderer. A failed load is visible and recoverable.
      status.textContent = 'The 3D match could not load.';
      const leave = document.createElement('button');
      leave.textContent = 'Return to the map';
      leave.addEventListener('click', () => bout.returnToDojo());
      status.append(leave);
    });
}
