// Connects a BattleScene's ring match (singles or 2v2 tag) to the live 3D stage.
import type { BattleScene } from '../BattleScene';
import type { CombatUnit } from '../battle/types';
import { MatchStage, type StageMemberState } from './matchStage';

/** A one-on-one ring match or a 2v2 tag match gets the 3D stage; brawls, cage, trios and gauntlet keep 2D. */
export function show3DMatch(bout: Pick<BattleScene, 'match' | 'players' | 'rivals'>): boolean {
  if (bout.match.areaMatchType || bout.match.isSteelCage || bout.match.isGauntlet) return false;
  const singles = bout.players.length === 1 && bout.rivals.length === 1;
  const tag = bout.match.format === 'tag' && bout.players.length === 2 && bout.rivals.length === 2;
  return singles || tag;
}

/** The man actually in the ring for his side (the partner on the apron is not the one down or moving). */
function legalMan(team: CombatUnit[]): CombatUnit | undefined {
  return (
    team.find((u) => !u.onApron && u.activeSlot >= 0 && !u.ko) ??
    team.find((u) => u.activeSlot >= 0 && !u.ko) ??
    team[0]
  );
}

function memberStates(bout: Pick<BattleScene, 'players' | 'rivals'>): {
  players: StageMemberState[];
  rivals: StageMemberState[];
} {
  const state = (u: CombatUnit): StageMemberState => ({
    uid: u.uid,
    onApron: u.onApron,
    down: u.stance === 'down',
    hidden: u.ko || u.activeSlot < 0,
  });
  return { players: bout.players.map(state), rivals: bout.rivals.map(state) };
}

export function startMatch3D(bout: BattleScene): void {
  if (!show3DMatch(bout)) return;
  const host = document.getElementById('game-container');
  if (!host) return;
  const roster = [
    ...bout.players.map((u) => ({ uid: u.uid, team: 'player' as const })),
    ...bout.rivals.map((u) => ({ uid: u.uid, team: 'rival' as const })),
  ];
  void MatchStage.start(host, roster)
    .then((stage) => {
      if (!bout.sys.isActive()) {
        stage.dispose();
        return;
      }
      bout.match3d = stage;
      stage.layout(bout.stage.view);
      const sync = (glide: boolean) => {
        if (!bout.sys.isActive() || bout.match3d !== stage) return;
        const states = memberStates(bout);
        stage.syncMembers(states.players, states.rivals, glide);
      };
      sync(false);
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
            if (!bout.sys.isActive() || bout.match3d !== stage) return;
            stage.finishMove([legalMan(bout.players)?.stance === 'down', legalMan(bout.rivals)?.stance === 'down']);
          }, 0);
        });
      };
      // a man who was down gets to his feet at the start of a turn; keep the 3D ring in step
      const syncTurn = () => {
        window.setTimeout(() => sync(false), 0);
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
      // changeMen calls layoutArena after a partner steps in or out, so that keeps the 3D ring in step too
      const layout = bout.layoutArena.bind(bout);
      bout.layoutArena = () => {
        layout();
        sync(true);
      };
    })
    .catch((error) => console.error('3D match unavailable:', error));
}
