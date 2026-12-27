// Which screen draws the open modal, and wiring up whatever it drew.
import { bindChrome } from './chrome';
import { bookingHtml, bindBooking } from './booking';
import { managersHtml, bindManagers } from './managers';
import { arrestedHtml, cellmateHtml, copHtml, guardTalkHtml, jailDeskHtml, bindJail } from './jail';
import { closetHtml, bindCloset } from './closet';
import { stylesHtml } from './styles';
import { rankingsHtml, inspectorHtml, bindRankings } from './rankings';
import { trainingHtml, bindTraining } from './training';
import { rosterHtml, bindRoster } from './roster';
import { postFightHtml, bindPostFight } from './postFight';
import { infightingHtml, bindInfighting } from './infighting';
import { goalsHtml, bindGoals } from './goals';
import { encounterHtml, bindEncounter } from './encounter';
import { doubleCrossHtml, bindDoubleCross } from './doubleCross';
import type { UIManager } from '../UIManager';

/** One entry per modal: a new screen is a new file and a line here. */
const SCREENS: Partial<Record<UIManager['activeModal'], (ui: UIManager) => string>> = {
  matches: bookingHtml,
  managers: managersHtml,
  arrested: arrestedHtml,
  jail_cellmate: cellmateHtml,
  cop_confrontation: copHtml,
  guard_talk: guardTalkHtml,
  jail_desk: jailDeskHtml,
  closet: closetHtml,
  styles: stylesHtml,
  rankings: rankingsHtml,
  inspector: inspectorHtml,
  train: trainingHtml,
  roster: rosterHtml,
  post_fight: postFightHtml,
  infighting: infightingHtml,
  goals: goalsHtml,
  encounter: encounterHtml,
  double_cross: doubleCrossHtml,
};

/** The HTML for whichever modal is open; nothing when none is. */
export function renderActiveModalHtml(ui: UIManager): string {
  return SCREENS[ui.activeModal]?.(ui) ?? '';
}

export function bindModalEvents(ui: UIManager): void {
  bindChrome(ui);
  bindBooking(ui);
  bindManagers(ui);
  bindJail(ui);
  bindCloset(ui);
  bindRankings(ui);
  bindTraining(ui);
  bindRoster(ui);
  bindPostFight(ui);
  bindInfighting(ui);
  bindGoals(ui);
  bindEncounter(ui);
  bindDoubleCross(ui);
}
