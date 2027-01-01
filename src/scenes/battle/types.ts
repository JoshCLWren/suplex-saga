// What a bout is made of, shared by the scene, its modules and the overlay.
import Phaser from 'phaser';
import type { Stance } from '../../data/moves';
import type { TurnStamina } from './turnStamina';
import type { DefeatStakesSummary, MatchPopularitySummary } from '../../systems/gameState';
import type { PracticeObjective, PracticeOutcome } from '../../systems/practice/challenge';
import type { InjuryKind, MatchDef, MoveDef, TeamMoveDef, WrestlerAppearance, WrestlingStyle } from '../../types';

/** One line of the match menu. Everything a man knows is listed; what he cannot do says why. */
export interface MenuEntry {
  key: string;
  label: string;
  sub: string;
  /** Why it cannot be done now. */
  locked?: string;
  tone?: 'hot' | 'team' | 'dirty' | 'plain';
}

export interface CombatUnit {
  uid: string;
  team: 'player' | 'rival';
  templateId: string;
  name: string;
  styles: WrestlingStyle[];
  spriteKey: string;
  nativeFacing: 'right' | 'left';
  heightScale: number;
  unitScale: number;
  visibleHeight: number;
  tint?: number;
  appearance: WrestlerAppearance;
  hp: number;
  maxHp: number;
  sta: number;
  maxSta: number;
  /** Ephemeral, ordinary gym turn allowance; never persisted. */
  turnStamina?: TurnStamina;
  strike: number;
  grapple: number;
  def: number;
  spd: number;
  guarding: boolean;
  tauntBuff: boolean;
  ko: boolean; // out of the match: pinned, tapped out, thrown out or disqualified
  outCold?: boolean; // knocked senseless: he goes to the hospital
  down: boolean; // out of health and flat on the mat, but still in the match
  downChances: number; // turns the other side has had to finish him while he is down
  stance: Stance; // standing, turned around, down, or up on the top rope
  stunned: number; // turns lost since he was put down or turned around
  rivalRopeFollowUp?: string; // one AI turn, never stored in saves
  ropeRebound?: { hp: number }; // temporary next-attack momentum allowance
  momentum: number; // 0..100, earned by landing moves and spent on the big ones
  lieX: number;
  lieFace: 'up' | 'down';
  holding?: string; // weapon still in his hands
  climbing: boolean; // halfway up the steel cage
  knockedOff?: boolean; // shoved off the turnbuckle: it costs him his next turn
  waitingOutside?: boolean; // on the floor, daring the other man to come out
  held?: boolean; // caught in a locked submission
  signatureIsHold?: boolean;
  neckInjury: boolean;
  loyalty: number;
  injury: InjuryKind | null; // Random mid-match injury locking a move
  activeSlot: number; // 0..activeSlots-1 if in-ring, -1 if KO'd or waiting Gauntlet entrant
  turnsIn: number; // turns wrestled since he was tagged in
  onApron: boolean; // waiting outside the ropes: he cannot be hit until he steps in
  moves: MoveDef[];
  signatureName?: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Image;
  /** Mat line the wrestler is over while he is out of his own spot. */
  groundY?: number;
  /** True for actual gym singles; spawn home is a viewport anchor, not a between-turn destination. */
  spatialContinuity?: boolean;
  continuityCentreX?: number;
  homeX: number;
  homeY: number;
}

export interface BattleUISnapshot {
  match: MatchDef;
  phase: 'intro' | 'player_menu' | 'animating' | 'ending' | 'post_match' | 'victory' | 'defeat';
  loadingFighters?: boolean;
  matchStarting?: boolean;
  graphicsInterrupted?: boolean;
  exchange: number;
  activeUnitUid: string | null;
  players: CombatUnit[];
  rivals: CombatUnit[];
  crowdHype: number;
  logText: string;
  practice?: {
    challengeId: string;
    title: string;
    phase: number;
    totalPhases: number;
    coachSays: string;
    coachName: string;
    feedback?: string;
    suggestions: readonly string[];
    objective: PracticeObjective;
    count: number;
    exchange: number;
    exchangeCap: number;
    outcome: PracticeOutcome;
  };
  actionNotice?: string;
  gauntletEliminations: number;
  gauntletTotal: number;
  areaMechanicStatus?: string;
  bankTurnsLeft?: number;
  unlockedTeamMove?: {
    partnerUid: string;
    partnerName: string;
    chemistry: number;
    tier: number;
    tierLabel: string;
    move: TeamMoveDef;
  } | null;
  postMatchChoices?: MenuEntry[];
  /** Up while a match with no referee is being called. */
  finishCall?: { title: string; why: string };
  result?: {
    victory: boolean;
    gymChapterCompleted?: boolean;
    isDQ?: boolean;
    finishText?: string;
    cashEarned: number;
    xpEarned: number;
    levelUps: string[];
    isChampionship: boolean;
    isGauntlet: boolean;
    eliminations?: number;
    popSummary?: MatchPopularitySummary;
    defeatStakes?: DefeatStakesSummary;
    openingRespectFace?: number;
    practiceReward?: { xp: number; stamina: number };
    openingCheat?: 'caught' | 'escaped';
    postMatchMoment?: {
      kind: 'celebration' | 'humiliation';
      title: string;
      description: string;
      moralityDelta: number;
      popDelta: number;
      ruleBreakerLevel?: number;
      postBellAttacks?: number;
      heelDelta?: number;
      faceDelta?: number;
    };
  };
}

export function getInjuryLabel(injury: InjuryKind): string {
  switch (injury) {
    case 'sprained_wrist':
      return 'SPRAINED WRIST (No strikes)';
    case 'tweaked_back':
      return 'TWEAKED BACK (No throws)';
    case 'sore_shoulder':
      return 'SORE SHOULDER (No big moves)';
    case 'bruised_ribs':
      return 'BRUISED RIBS (No taunts)';
  }
}
