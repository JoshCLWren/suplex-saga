import type { Move } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { rulesPanel } from './editorRulesPanel';
import { propPanel } from './editorPropPanel';
import { contactPanel } from './editorContactPanel';
import { metadataPanelCommit } from './editorPanelCommits';
import { button, element, input, sel } from './editorDom';
import { applyDetail, type PoseDetail } from './editorHandPose';
import { selectionAt, type Selection } from './editorEdit';

export interface DetailPanelOptions {
  current: () => Move | undefined;
  select: (who: Role) => Selection | undefined;
  /** Pose edits (head, hands, body drag, turn) may separate bodies. */
  commit: (next: Move) => void;
  /** Rules, contact spans and held-prop spans are metadata: never nudge an authored pose. */
  commitMetadata: (next: Move) => void;
  report: (s: string) => void;
}
export function detailPanel(o: DetailPanelOptions) {
  const metadata = metadataPanelCommit(o);
  rulesPanel(element('author-extra', HTMLSpanElement), metadata);
  const actor = sel('turn-who'),
    hand = sel('detail-hand'),
    shape = sel('detail-shape'),
    nod = input('detail-nod'),
    turn = input('detail-turn');
  const refreshContacts = contactPanel(element('scene-extra', HTMLDivElement), {
    ...metadata,
    outcome: () => sel('outcome').value,
    key: () => sel('key').value,
  });
  const refreshProps = propPanel(element('scene-extra', HTMLDivElement), {
    ...metadata,
    outcome: () => sel('outcome').value,
    key: () => sel('key').value,
  });
  const scope = () => o.select(actor.value === 'defender' ? 'defender' : 'attacker');
  const refresh = () => {
    refreshContacts();
    refreshProps();
    const move = o.current(),
      s = scope();
    button('detail-set-head').disabled = button('detail-set-hand').disabled = !move || !s;
    if (!move || !s) return;
    const { man } = selectionAt(move, s);
    const selected = hand.value === 'leftHand' ? 'leftHand' : 'rightHand';
    nod.value = String(man.head.nod);
    turn.value = String(man.head.turn);
    shape.value = man[selected].shape;
  };
  function commit(edit: PoseDetail) {
    const move = o.current(),
      s = scope();
    if (!move || !s) return;
    try {
      o.commit(applyDetail(move, s, edit));
      o.report('Updated ' + s.who + ' at ' + s.pose + '.');
    } catch (err) {
      o.report(String(err));
    }
  }
  actor.addEventListener('change', refresh);
  hand.addEventListener('change', refresh);
  button('detail-set-head').onclick = () => commit({ kind: 'head', nod: nod.valueAsNumber, turn: turn.valueAsNumber });
  button('detail-set-hand').onclick = () => {
    const value = shape.value;
    if (value === 'open' || value === 'grip' || value === 'fist')
      commit({ kind: 'hand', hand: hand.value === 'leftHand' ? 'leftHand' : 'rightHand', shape: value });
  };
  return refresh;
}
