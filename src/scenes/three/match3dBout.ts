// Connects a BattleScene's fight to the live 3D stage: every match type, every man in it.
import type { BattleScene } from '../BattleScene';
import type { CombatUnit } from '../battle/types';
import { MatchStage, type ManState } from './matchStage';
import { MAT } from './ring3d';

type Bout = Pick<BattleScene, 'players' | 'rivals' | 'ringBox'>;

/** How much of the mat the men use: the rest is the ropes' side of it. */
const SPREAD_X = MAT * 0.8;
const SPREAD_Z = MAT * 0.5;

/** Reads each man's place in the fight from where the match has put him. */
export function manStates(bout: Bout): ManState[] {
  const { left, right, top, bottom } = bout.ringBox;
  const wide = Math.max(1, right - left);
  const deep = Math.max(1, bottom - top);
  const men = [...bout.players, ...bout.rivals].filter((u): u is CombatUnit => !!u.sprite && u.sprite.visible);
  return men.map((u) => {
    const x = ((u.sprite!.x - left) / wide - 0.5) * SPREAD_X;
    const z = ((u.sprite!.y - top) / deep - 0.5) * SPREAD_Z;
    return {
      uid: u.uid,
      model: u.appearance.model ?? '',
      x,
      z,
      face: u.sprite!.flipX ? -1 : 1,
      down: u.stance === 'down' || u.ko,
    };
  });
}

export function startMatch3D(bout: BattleScene): void {
  const host = document.getElementById('game-container');
  if (!host) return;
  void MatchStage.start(host, !bout.match.areaMatchType)
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      stage.layout(bout.stage.view);
      const sync = () => stage.sync(manStates(bout));
      bout.events.on('postupdate', sync);
      bout.events.once('shutdown', () => bout.events.off('postupdate', sync));
      const play = bout.stage.play.bind(bout.stage);
      bout.stage.play = (options, retried) => {
        const started = performance.now();
        sync();
        const clipMs = stage.playMove(
          options.attacker.uid,
          options.target.uid,
          options.move.id,
          options.outcome === 'land'
        );
        // let the 3D clip finish even when the 2D move keys are shorter
        return play(options, retried).then(
          () =>
            new Promise<void>((resolve) => {
              window.setTimeout(resolve, Math.max(0, clipMs - (performance.now() - started)));
            })
        );
      };
    })
    .catch((error) => console.error('3D match unavailable:', error));
}
