// Connects a BattleScene's singles ring match to the live 3D stage.
import type { BattleScene } from '../BattleScene';
import { MatchStage } from './matchStage';

/** Only a one-on-one ring match gets the 3D stage; brawls, cage matches and tag teams keep 2D. */
export function show3DMatch(bout: Pick<BattleScene, 'match' | 'players' | 'rivals'>): boolean {
  return !bout.match.areaMatchType && !bout.match.isSteelCage && bout.players.length === 1 && bout.rivals.length === 1;
}

export function startMatch3D(bout: BattleScene): void {
  if (!show3DMatch(bout)) return;
  const host = document.getElementById('game-container');
  if (!host) return;
  void MatchStage.start(host, [bout.players[0].appearance, bout.rivals[0].appearance])
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      stage.layout(bout.stage.view);
      const play = bout.stage.play.bind(bout.stage);
      bout.stage.play = (options, retried) => {
        const started = performance.now();
        const promise = play(options, retried);
        const clipMs = stage.playMove(options.attacker.team === 'player', options.move.id, options.outcome === 'land', [
          false,
          false,
        ]);
        // let the 3D clip finish even when the 2D move keys are shorter
        const clipDone = promise.then(
          () =>
            new Promise<void>((resolve) => {
              const left = clipMs - (performance.now() - started);
              if (left > 0) window.setTimeout(resolve, left);
              else resolve();
            })
        );
        return clipDone.then(() => {
          // the match sets who is down just after the move resolves, so read it on the next tick
          window.setTimeout(() => {
            if (!bout.sys.isActive() || !bout.match3d) return;
            stage.finishMove([bout.players[0].stance === 'down', bout.rivals[0].stance === 'down']);
          }, 0);
        });
      };
      // a man who was down gets to his feet at the start of a turn; keep the 3D ring in step
      const syncTurn = () => {
        window.setTimeout(() => {
          if (!bout.sys.isActive() || !bout.match3d) return;
          stage.setDown([bout.players[0].stance === 'down', bout.rivals[0].stance === 'down']);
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
    })
    .catch((error) => console.error('3D match unavailable:', error));
}
