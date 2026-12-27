import { Thumbstick } from './thumbstick';
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../data/roster';
import type { BattleScene, BattleUISnapshot } from '../scenes/BattleScene';
import type { DojoInteractable, DojoScene } from '../scenes/DojoScene';
import { sound } from '../systems/audio';
import { openCreateWrestler } from './createWrestler';
import { loanOverdue } from '../systems/loanShark';
import { gameState } from '../systems/gameState';
import { HeavyBagGame } from './heavyBag';
import type {
  InfightingEvent,
  MatchDef,
  RivalStable,
  RovingAltercation,
  WrestlerAppearance,
  WrestlerTemplate,
} from '../types';
import { RhythmNote } from './screens/shared';
import { renderOverworldHUD } from './screens/overworldHud';
import { renderBattleUI } from './screens/battleHud';
import { handleSquatLaneHit } from './screens/squatRack';

export class UIManager {
  root: HTMLElement;
  game: Phaser.Game;
  talkTarget: { id: string; name: string } | null = null;
  newsShownUntil = 0;
  lastHudHtml = '';
  proximityTarget: DojoInteractable | null = null;
  battleSnap: BattleUISnapshot | null = null;
  /** The match menu shows as many moves as fit, then a button for the next page. */
  menuFits = 12;
  menuPage = 0;
  menuTurnKey = '';
  /** The opponent the match menu is aimed at. */
  battleTargetUid: string | null = null;
  pendingExpelWarningId: string | null = null;
  lastBattleLayoutKey = '';
  modalOpenedAt = 0;
  activeModal:
    | 'none'
    | 'draft'
    | 'train'
    | 'scout'
    | 'matches'
    | 'rankings'
    | 'managers'
    | 'roster'
    | 'inspector'
    | 'closet'
    | 'styles'
    | 'jail_desk'
    | 'teller'
    | 'loan_shark'
    | 'guard_talk'
    | 'encounter'
    | 'infighting'
    | 'goals'
    | 'arrested'
    | 'jail_cellmate'
    | 'cop_confrontation'
    | 'double_cross' = 'none';
  guardSays = '';
  modalPayload: {
    station?: 'heavy_bag' | 'squat_rack' | 'ring_drills';
    npcId?: string;
    inspectWrestlerId?: string;
    rivalStable?: RivalStable;
    altercation?: RovingAltercation;
    infighting?: InfightingEvent;
  } = {};

  // Rankings & Manager Inspector state
  inspectedStableId: string | null = null;

  // Shared training state
  trainWrestlerId = 'rocco';
  trainResultText = '';
  trainResultBad = false;

  bag: HeavyBagGame | null = null;

  // Squat Rack Rhythm Minigame state (3-lane falling notes + neck injury risk)
  squatActive = false;
  squatRaf = 0;
  squatElapsed = 0;
  squatNotes: RhythmNote[] = [];
  squatHits = 0;
  squatPerfects = 0;
  squatMisses = 0;
  squatWindowMult = 1.0;
  squatFeedback = 'Hit A / S / D (or tap pads) when notes cross the GOLD line!';

  constructor(game: Phaser.Game) {
    this.game = game;
    this.root = document.getElementById('ui-root')!;
    new Thumbstick(this.root, (x, y) => {
      sound.unlock();
      this.getDojoScene()?.setVirtualMove(x, y);
    });

    this.game.events.on('dojo-proximity', (target: DojoInteractable | null) => {
      this.proximityTarget = target;
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
      }
    });

    this.game.events.on('dojo-talk-target', (target: { id: string; name: string } | null) => {
      this.talkTarget = target;
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
      }
    });

    this.game.events.on('room-changed', (room: string) => {
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
        if (room === 'streets' && loanOverdue(gameState.data)) this.openModal('loan_shark');
      }
    });

    this.game.events.on('dojo-interact', (item: DojoInteractable) => {
      if (item.kind === 'ring') {
        this.openModal('matches');
      } else if (item.kind === 'heavy_bag') {
        this.openModal('train', { station: 'heavy_bag' });
      } else if (item.kind === 'squat_rack') {
        this.openModal('train', { station: 'squat_rack' });
      } else if (item.kind === 'closet') {
        this.openModal('closet');
      } else if (item.kind === 'managers') {
        this.openModal('managers');
      } else if (item.kind === 'jail_desk') {
        this.openModal('jail_desk');
      } else if (item.kind === 'teller' || item.kind === 'loan_shark') {
        this.openModal(item.kind);
      } else if (item.kind === 'bank_vault') {
        const opp = ALL_WRESTLER_LIST[24]?.id ?? 'w_25';
        this.startCustomMatch(gameState.createAreaMatch('vault_heist', opp));
      } else if (item.kind === 'grocery_checkout') {
        this.openModal('roster');
      }
    });

    this.game.events.on('dojo-wrestler-altercation', (altercation: RovingAltercation) => {
      if (this.activeModal === 'none') this.openModal('encounter', { altercation });
    });

    this.game.events.on('dojo-infighting', (infighting: InfightingEvent) => {
      this.openModal('infighting', { infighting });
    });

    this.game.events.on('dojo-jail-cellmate', () => {
      this.openModal('jail_cellmate');
    });

    this.game.events.on('dojo-infighting-cleared', () => {
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
      }
    });

    this.game.events.on('dojo-hud-refresh', () => {
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
      }
    });

    this.game.events.on('dojo-news', () => {
      // News shows for a moment, then the line goes back to what to do next
      this.newsShownUntil = Date.now() + 6000;
      window.setTimeout(() => {
        if (Date.now() >= this.newsShownUntil && gameState.screen === 'playing' && this.activeModal === 'none') {
          this.renderOverworldHUD();
        }
      }, 6100);
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
      }
    });

    this.game.events.on('battle-ui-update', (snap: BattleUISnapshot) => {
      this.battleSnap = snap;
      renderBattleUI(this);
    });

    this.game.events.on('battle-ended', () => {
      this.battleSnap = null;
      this.lastBattleLayoutKey = '';
      this.activeModal = 'none';
      if (this.tryOpenPendingDoubleCross()) {
        return;
      }
      this.renderOverworldHUD();
    });

    // Global keyboard shortcuts for minigames & menus
    window.addEventListener('keydown', (e) => {
      if (gameState.screen === 'title') return;

      // Heavy Bag L/R Punch input
      if (this.bag) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.bag?.punch('left');
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.bag?.punch('right');
        }
        return;
      }

      // Squat Rack 3-Lane Rhythm input
      if (this.squatActive) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          handleSquatLaneHit(this, 0);
        } else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Space') {
          e.preventDefault();
          handleSquatLaneHit(this, 1);
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          handleSquatLaneHit(this, 2);
        }
        return;
      }

      if (this.activeModal === 'draft') return;

      if (e.code === 'Escape' || e.code === 'KeyX') {
        if (this.activeModal !== 'none' && this.activeModal !== 'double_cross') {
          sound.playSfx('sfx_menu_move');
          this.closeModal();
        }
        return;
      }

      if (this.battleSnap?.phase === 'player_menu') {
        const btns = Array.from(this.root.querySelectorAll<HTMLButtonElement>('.cmd-btn:not(:disabled)'));
        if (btns.length === 0) return;
        let idx = btns.findIndex((b) => b.classList.contains('selected'));
        if (idx < 0) idx = 0;

        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          idx = (idx + 1) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('selected', i === idx));
          sound.playSfx('sfx_menu_move');
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          idx = (idx - 1 + btns.length) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('selected', i === idx));
          sound.playSfx('sfx_menu_move');
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          idx = (idx + 2) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('selected', i === idx));
          sound.playSfx('sfx_menu_move');
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          idx = (idx - 2 + btns.length) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('selected', i === idx));
          sound.playSfx('sfx_menu_move');
        } else if (e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          btns[idx]?.click();
        }
      }
    });

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (gameState.screen === 'playing' && this.activeModal === 'none') {
          this.renderOverworldHUD();
        }
      }, 120);
    });
  }

  getDojoScene(): DojoScene | undefined {
    return this.game.scene.getScene('DojoScene') as DojoScene | undefined;
  }

  getBattleScene(): BattleScene | undefined {
    return this.game.scene.getScene('BattleScene') as BattleScene | undefined;
  }

  syncTouchControls(): void {
    // Touch controls are rendered natively as non-overlapping game-styled controls in renderOverworldHUD()
  }

  /** New game: make your own wrestler. The rest of the roster stays random. */
  openDraftScreen(): void {
    this.activeModal = 'draft';
    this.getDojoScene()?.setModalOpen(true);
    openCreateWrestler(this.root, (hero, stableName) => {
      void this.beginCareer(hero, stableName);
    });
  }

  async beginCareer(hero: WrestlerTemplate, stableName: string): Promise<void> {
    sound.playSfx('sfx_bell');
    await gameState.startDraftedGame(hero.id, stableName);
    gameState.saveCustomAppearance(hero.id, hero.appearance);
    this.trainWrestlerId = hero.id;
    gameState.screen = 'playing';
    gameState.startAutoSave();
    this.activeModal = 'none';
    const dojo = this.getDojoScene();
    // The map behind the title was built from the old save: build it again, or he starts where the last man stood
    dojo?.scene.restart();
    this.syncTouchControls();
    this.renderOverworldHUD();
  }

  showOverworld(): void {
    this.activeModal = 'none';
    this.syncTouchControls();
    this.renderOverworldHUD();
  }

  openModal(
    kind:
      | 'train'
      | 'scout'
      | 'matches'
      | 'rankings'
      | 'managers'
      | 'roster'
      | 'inspector'
      | 'closet'
      | 'styles'
      | 'jail_desk'
      | 'teller'
      | 'loan_shark'
      | 'guard_talk'
      | 'encounter'
      | 'infighting'
      | 'goals'
      | 'arrested'
      | 'jail_cellmate'
      | 'cop_confrontation'
      | 'double_cross',
    payload: {
      station?: 'heavy_bag' | 'squat_rack' | 'ring_drills';
      npcId?: string;
      inspectWrestlerId?: string;
      rivalStable?: RivalStable;
      altercation?: RovingAltercation;
      infighting?: InfightingEvent;
    } = {}
  ): void {
    this.stopAllMinigames();
    this.pendingExpelWarningId = null;
    this.activeModal = kind;
    this.modalOpenedAt = Date.now();
    this.modalPayload = payload;
    this.trainResultText = '';
    this.trainResultBad = false;
    if (!gameState.data.wrestlers[this.trainWrestlerId]) {
      this.trainWrestlerId = gameState.data.rosterIds[0];
    }
    this.getDojoScene()?.setModalOpen(true);
    this.renderOverworldHUD();
  }

  tryOpenPendingDoubleCross(): boolean {
    if (
      gameState.screen === 'playing' &&
      this.activeModal === 'none' &&
      !this.battleSnap &&
      gameState.canTriggerPendingDoubleCross()
    ) {
      this.openModal('double_cross');
      return true;
    }
    return false;
  }

  closeModal(): void {
    this.stopAllMinigames();
    this.pendingExpelWarningId = null;
    this.activeModal = 'none';
    this.getDojoScene()?.setModalOpen(false);
    this.renderOverworldHUD();
  }

  startCustomMatch(match: MatchDef | null): void {
    if (!match || match.rivals.length === 0) {
      sound.playSfx('sfx_timing_miss');
      const reason =
        gameState.lastBookingError ??
        'Booking declined: no eligible opponents are available (jailed or insufficient distinct entrants)!';
      gameState.pushNews(reason);
      // Always close any open modal (including double_cross) so the player is never trapped
      this.stopAllMinigames();
      this.pendingExpelWarningId = null;
      this.activeModal = 'none';
      this.getDojoScene()?.setModalOpen(false);
      this.renderOverworldHUD();
      return;
    }
    this.stopAllMinigames();
    this.pendingExpelWarningId = null;
    this.activeModal = 'none';
    this.getDojoScene()?.setModalOpen(false);
    gameState.pendingMatch = match;
    this.lastBattleLayoutKey = '';
    this.root.innerHTML = '';
    this.game.scene.start('BattleScene', { match });
  }

  lookOf(id: string): WrestlerAppearance {
    return (WRESTLER_TEMPLATES[id] ?? ALL_WRESTLER_LIST[0]).appearance;
  }

  stopAllMinigames(): void {
    this.bag?.stop();
    this.bag = null;
    this.squatActive = false;
    if (this.squatRaf) {
      cancelAnimationFrame(this.squatRaf);
      this.squatRaf = 0;
    }
  }

  renderOverworldHUD(): void {
    renderOverworldHUD(this);
  }
}
