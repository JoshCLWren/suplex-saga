// Connects a BattleScene's singles ring match to the live 3D stage.
import type { BattleScene } from '../BattleScene';
import { MatchStage } from './matchStage';

export function startMatch3D(bout: BattleScene): void {
  if (bout.match.areaMatchType || bout.players.length !== 1 || bout.rivals.length !== 1) return;
  const host = document.getElementById('game-container');
  if (!host) return;
  const looks = [bout.players[0].appearance, bout.rivals[0].appearance];
  void MatchStage.start(host, looks)
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      stage.layout(bout.stage.view);
      const play = bout.stage.play.bind(bout.stage);
      bout.stage.play = (options, retried) => {
        const promise = play(options, retried);
        stage.playMove(options.attacker.team === 'player', options.move.id, options.outcome === 'land', [false, false]);
        return promise.then(() => {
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
