import { IMPACT_SOUNDS, STANCES, type Move, type Result } from '../../src/data/moveFile/move';

type ImpactSound = NonNullable<Result['impact']>['sound'];
type Stance = Result['attackerEnds'];
export type OutcomeEdit =
  | { kind: 'held'; pose: string | null }
  | { kind: 'heldLoopFrom'; pose: string | null }
  | { kind: 'impact'; pose: string | null }
  | { kind: 'sound'; sound: ImpactSound }
  | { kind: 'end'; who: 'attacker' | 'defender'; stance: Stance };

/** Eligible already-locked keys. Invalid drafts can still clear the selection. */
export function heldLoopChoices(doc: Move, result: Result): string[] {
  if (doc.category !== 'hold' || result.id !== 'hit' || !result.impact || !result.heldPose) return [];
  const from = result.poses.findIndex((p) => p.id === result.impact?.pose);
  const to = result.poses.findIndex((p) => p.id === result.heldPose);
  return from >= 0 && to > from ? result.poses.slice(from + 1, to).map((p) => p.id) : [];
}

/** Edit only the chosen outcome metadata. Drafts may temporarily lack a required hold;
 * Ready and exported/game files still run the unchanged strict checker. */
export function editOutcome(doc: Move, outcome: string, edit: OutcomeEdit): Move {
  const r = doc.results.find((v) => v.id === outcome);
  if (!r) throw Error('Choose an outcome first.');
  let next: Result = r;
  const index = (pose: string) => {
    const at = r.poses.findIndex((p) => p.id === pose);
    if (at < 0) throw Error('Choose a named pose in this outcome.');
    return at;
  };
  switch (edit.kind) {
    case 'held':
      if (edit.pose !== null && index(edit.pose) === r.poses.length - 1)
        throw Error('A held pose needs release poses after it. Choose an earlier pose.');
      if (r.heldPose !== edit.pose) next = { ...r, heldPose: edit.pose };
      break;
    case 'heldLoopFrom':
      if (edit.pose !== null && !heldLoopChoices(doc, r).includes(edit.pose))
        throw Error('Choose an already-locked pose after impact and before held pose.');
      if (r.heldLoopFrom !== (edit.pose ?? undefined)) next = { ...r, heldLoopFrom: edit.pose ?? undefined };
      break;
    case 'impact':
      if (edit.pose === null) {
        if (r.id === 'hit') throw Error('A hit needs an impact. Choose a named pose.');
        if (r.impact !== null) next = { ...r, impact: null };
      } else {
        index(edit.pose);
        if (r.impact?.pose !== edit.pose)
          next = { ...r, impact: { pose: edit.pose, sound: r.impact?.sound ?? (r.id === 'miss' ? 'whoosh' : 'hit') } };
      }
      break;
    case 'sound':
      if (!r.impact) throw Error('Choose the impact pose before setting its sound.');
      if (!IMPACT_SOUNDS.includes(edit.sound)) throw Error('Choose an impact sound.');
      if (r.impact.sound !== edit.sound) next = { ...r, impact: { ...r.impact, sound: edit.sound } };
      break;
    case 'end':
      if (!STANCES.includes(edit.stance)) throw Error('Choose an end position.');
      if (edit.who === 'attacker' && r.attackerEnds !== edit.stance) next = { ...r, attackerEnds: edit.stance };
      if (edit.who === 'defender' && r.defenderEnds !== edit.stance) next = { ...r, defenderEnds: edit.stance };
  }
  if (next !== r && next.heldLoopFrom !== undefined && !heldLoopChoices(doc, next).includes(next.heldLoopFrom))
    throw Error('Clear or change the wrench-loop start before moving the impact or held pose.');
  return next === r ? doc : { ...doc, status: 'draft', results: doc.results.map((v) => (v === r ? next : v)) };
}
