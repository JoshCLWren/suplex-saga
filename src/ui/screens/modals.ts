// Which screen draws the open modal, and wiring up whatever it drew.
import { bindChrome, type ChromeUI } from './chrome';
import { bookingHtml, bindBooking, type BookingUI } from './booking';
import { managersHtml, bindManagers, type ManagersUI } from './managers';
import { arrestedHtml, cellmateHtml, copHtml, guardTalkHtml, jailDeskHtml, bindJail, type JailUI } from './jail';
import { closetHtml, bindCloset, type ClosetUI } from './closet';
import { stylesHtml } from './styles';
import { rankingsHtml, inspectorHtml, bindRankings, type RankingsUI } from './rankings';
import { trainingHtml, bindTraining, type TrainingUI } from './training';
import { rosterHtml, bindRoster, type RosterUI } from './roster';
import { infightingHtml, bindInfighting, type InfightingUI } from './infighting';
import { goalsHtml, bindGoals, type GoalsUI } from './goals';
import { encounterHtml, bindEncounter, type EncounterUI } from './encounter';
import { doubleCrossHtml, bindDoubleCross, type DoubleCrossUI } from './doubleCross';
import { savingsHtml, bindSavings, type SavingsUI } from './savings';
import { loanSharkHtml, bindLoanShark, type LoanSharkUI } from './loanShark';
import { heistHtml, bindHeist, type HeistUI } from './heist';

/** What the open screens need between them: the sum of what each one declares, and nothing more. */
export type ModalsUI = ChromeUI &
  BookingUI &
  ManagersUI &
  JailUI &
  ClosetUI &
  RankingsUI &
  TrainingUI &
  RosterUI &
  InfightingUI &
  GoalsUI &
  EncounterUI &
  DoubleCrossUI &
  SavingsUI &
  LoanSharkUI &
  HeistUI;

/** One entry per modal: a new screen is a new file and a line here. */
const SCREENS: Partial<Record<ModalsUI['activeModal'], (ui: ModalsUI) => string>> = {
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
  infighting: infightingHtml,
  goals: goalsHtml,
  encounter: encounterHtml,
  double_cross: doubleCrossHtml,
  teller: savingsHtml,
  loan_shark: loanSharkHtml,
  bank_vault: heistHtml,
};

/** The HTML for whichever modal is open; nothing when none is. */
export function renderActiveModalHtml(ui: ModalsUI): string {
  return SCREENS[ui.activeModal]?.(ui) ?? '';
}

export function bindModalEvents(ui: ModalsUI): void {
  bindChrome(ui);
  bindBooking(ui);
  bindManagers(ui);
  bindJail(ui);
  bindCloset(ui);
  bindRankings(ui);
  bindTraining(ui);
  bindRoster(ui);
  bindInfighting(ui);
  bindGoals(ui);
  bindEncounter(ui);
  bindDoubleCross(ui);
  bindSavings(ui);
  bindLoanShark(ui);
  bindHeist(ui);
}
