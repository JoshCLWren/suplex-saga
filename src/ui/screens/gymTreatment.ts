// The playable first gym exposes the existing treatment item, not a new shop or recovery rule.
import { ITEMS } from '../../data/roster';
import { getInjuryLabel } from '../../scenes/battle/types';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { boutInjury } from '../../systems/injuries';
import { treatGymInjuries, type GymTreatmentAction } from '../../systems/state/gymTreatment';

interface TreatmentOffer {
  id: string;
  injury: string;
  action: GymTreatmentAction;
  label: string;
  affordable: boolean;
  shortage: number;
}

function treatmentOffer(): TreatmentOffer | undefined {
  const { data, screen } = gameState;
  if (!data.gym || screen !== 'playing') return;
  const wrestler = data.wrestlers[data.rosterIds[0]];
  if (!wrestler) return;
  const injury = boutInjury(wrestler.injuries);
  if (!injury && !wrestler.neckInjury) return;
  const item = ITEMS.neck_brace;
  const kits = data.inventory.neck_brace;
  return {
    id: wrestler.id,
    injury: wrestler.neckInjury ? 'NECK INJURY' : injury ? getInjuryLabel(injury) : '',
    action: kits > 0 ? 'use' : 'treat',
    label: kits > 0 ? `Use ${item.name} (x${kits})` : `Treat injuries ($${item.cost})`,
    affordable: kits > 0 || data.cash >= item.cost,
    shortage: Math.max(0, item.cost - data.cash),
  };
}

export function renderGymTreatment(host: HTMLElement, refresh: () => void): void {
  host.replaceChildren();
  const offer = treatmentOffer();
  const { data, screen } = gameState;
  const wrestler = data.wrestlers[data.rosterIds[0]];
  host.hidden = !data.gym || screen !== 'playing' || !wrestler;
  if (host.hidden) return;
  if (!offer) {
    const note = document.createElement('p');
    note.textContent = `Physio Kit ($${ITEMS.neck_brace.cost}) · Fit to fight; no treatment needed. Kits owned: ${data.inventory.neck_brace}.`;
    host.append(note);
    return;
  }
  const status = document.createElement('p');
  status.className = 'badge-danger';
  status.textContent = offer.injury;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-retro gold hud-btn-sm';
  button.dataset.gymTreatment = offer.action;
  button.textContent = offer.label;
  button.disabled = !offer.affordable;
  button.onclick = () => {
    // Re-read the current career and expected action: a stale Treat click cannot spend twice,
    // and a stale Use click cannot treat another wrestler or a match that already began.
    const current = treatmentOffer();
    if (button.disabled || !current?.affordable || current.id !== offer.id || current.action !== offer.action) return;
    button.disabled = true;
    const ok = treatGymInjuries(gameState, offer.id, offer.action);
    if (ok) sound.playSfx('sfx_timing_perfect');
    refresh();
  };
  host.append(status, button);
  const note = document.createElement('p');
  note.textContent = !offer.affordable
    ? `Need $${offer.shortage} more to buy a kit.`
    : `A kit ($${ITEMS.neck_brace.cost}) clears current injuries before your next bout. Kits owned: ${data.inventory.neck_brace}.`;
  host.append(note);
}
