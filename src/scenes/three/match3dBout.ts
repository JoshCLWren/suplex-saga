// Connects a BattleScene's singles ring match to the live 3D stage.
import type { BattleScene } from '../BattleScene';
import { ringPose } from './matchMotion';
import { MatchStage } from './matchStage';

/** Only a one-on-one ring match gets the 3D stage; brawls, cage matches and tag teams keep 2D. */
export function show3DMatch(bout: Pick<BattleScene, 'match' | 'players' | 'rivals'>): boolean {
  return !bout.match.areaMatchType && !bout.match.isSteelCage && bout.players.length === 1 && bout.rivals.length === 1;
}

export function startMatch3D(bout: BattleScene): void {
  if (!show3DMatch(bout)) return;
  const host = document.getElementById('game-container');
  if (!host) return;
  void MatchStage.start(host)
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      stage.layout(bout.stage.view);
      // Throws, counters, pin escapes and run-ins can all change stance outside stage.play.
      stage.readPoses = () => (bout.hold ? null : [ringPose(bout.players[0]), ringPose(bout.rivals[0])]);
      const play = bout.stage.play.bind(bout.stage);
      bout.stage.play = async (options, retried) => {
        // Pair loading can re-enter play. The first invocation owns the live clip.
        if (retried) return play(options, true);
        stage.playMove(
          options.attacker.team === 'player',
          options.move.id,
          options.outcome === 'land',
          options.move.group === 'strike',
          options.keep
        );
        try {
          await Promise.all([play(options, retried), stage.whenMoveDone()]);
        } finally {
          stage.finishMove();
        }
      };
    })
    .catch((error) => console.error('3D match unavailable:', error));
}
