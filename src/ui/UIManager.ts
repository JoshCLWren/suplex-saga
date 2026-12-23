import { Thumbstick } from './thumbstick';
import { describeWinCondition, getFinishRuleLabel } from '../systems/matchRules';
import {
  ALL_WRESTLER_LIST,
  CLOSET_UPGRADES,
  ITEMS,
  MANAGERS,
  SHOP_WEAPONS,
  TEAM_COLOR_SCHEMES,
  TEAM_OUTFITS,
  WEAPON_CATALOG,
  WRESTLER_TEMPLATES,
} from '../data/roster';
import {
  ALL_WRESTLING_STYLES,
  getStyleMatchups,
  getStyleEffectiveness,
  renderStyleBadgesHtml,
  STYLE_COLORS,
} from '../data/styles';
import { getInjuryLabel, type BattleScene, type BattleUISnapshot, CombatUnit } from '../scenes/BattleScene';
import type { DojoInteractable, DojoScene } from '../scenes/DojoScene';
import { sound } from '../systems/audio';
import { openCreateWrestler } from './createWrestler';
import { startTalking, talkHtml } from './talk';
import {
  gameState,
  TITLE_BRIBE_COST,
  TITLE_POPULARITY_REQ,
  xpForNextLevel,
} from '../systems/gameState';
import {
  renderChampionshipsBoardHtml,
  renderSpotterSelectorHtml,
  renderWrestlerInspectorHtml,
} from './wrestlerInspector';
import type {
  InfightingEvent,
  InventoryState,
  MatchDef,
  OverworldPostFightData,
  OverworldRoomId,
  RivalStable,
  RovingAltercation,
  TitleTier,
  WrestlerTemplate,
} from '../types';

interface RhythmNote {
  id: number;
  lane: 0 | 1 | 2;
  targetTime: number; // seconds from start
  judged: boolean;
  result?: 'perfect' | 'good' | 'miss';
}

/** What the two styles do to your damage. The styles themselves are named under each man's health. */
function styleHint(attacker: { styles: CombatUnit['styles'] }, target: { styles: CombatUnit['styles'] }): string {
  const { multiplier } = getStyleEffectiveness(attacker.styles, target.styles);
  if (multiplier === 1) return '';
  const strong = multiplier > 1;
  const words = strong ? `Your style beats his: x${multiplier} damage` : multiplier === 0 ? 'Your style barely hurts him' : `Your style is weak on him: x${multiplier} damage`;
  return `<span class="style-hint" style="color:${strong ? '#5cf08b' : '#ffa07a'}">${words}</span>`;
}

export class UIManager {
  private root: HTMLElement;
  private game: Phaser.Game;
  private talkTarget: { id: string; name: string } | null = null;
  private newsShownUntil = 0;
  private lastOwLayout = '';
  private lastHudHtml = '';
  private proximityTarget: DojoInteractable | null = null;
  private battleSnap: BattleUISnapshot | null = null;
  /** The match menu shows as many moves as fit, then a button for the next page. */
  private menuFits = 12;
  private menuPage = 0;
  private menuTurnKey = '';
  /** The opponent the match menu is aimed at. */
  private battleTargetUid: string | null = null;
  private pendingExpelWarningId: string | null = null;
  private lastBattleLayoutKey = '';
  private activeModal:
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
    | 'encounter'
    | 'post_fight'
    | 'infighting'
    | 'goals'
    | 'arrested'
    | 'jail_cellmate'
    | 'cop_confrontation'
    | 'double_cross' = 'none';
  private modalPayload: {
    station?: 'heavy_bag' | 'squat_rack' | 'ring_drills';
    npcId?: string;
    inspectWrestlerId?: string;
    rivalStable?: RivalStable;
    altercation?: RovingAltercation;
    postFight?: OverworldPostFightData;
    infighting?: InfightingEvent;
  } = {};


  // Rankings & Manager Inspector state
  private inspectedStableId: string | null = null;

  // Shared training state
  private trainWrestlerId = 'rocco';
  private trainResultText = '';
  private trainResultBad = false;

  // Heavy Bag Minigame state (Alternating L/R punch + O2 + timer)
  private bagActive = false;
  private bagRaf = 0;
  private bagPunches = 0;
  private bagTarget = 16;
  private bagTimeLeft = 12;
  private bagMaxTime = 12;
  private bagO2 = 100;
  private bagLastHand: 'left' | 'right' | null = null;
  private bagFeedback = 'Press A/LEFT and D/RIGHT alternately!';
  private bagO2Drain = 7.5;

  // Squat Rack Rhythm Minigame state (3-lane falling notes + neck injury risk)
  private squatActive = false;
  private squatRaf = 0;
  private squatElapsed = 0;
  private squatNotes: RhythmNote[] = [];
  private squatHits = 0;
  private squatPerfects = 0;
  private squatMisses = 0;
  private squatWindowMult = 1.0;
  private squatFeedback = 'Hit A / S / D (or tap pads) when notes cross the GOLD line!';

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

    this.game.events.on('room-changed', () => {
      if (gameState.screen === 'playing' && this.activeModal === 'none') {
        this.renderOverworldHUD();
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
      } else if (item.kind === 'bank_vault') {
        const opp = ALL_WRESTLER_LIST[24]?.id ?? 'w_25';
        this.startCustomMatch(gameState.createAreaMatch('vault_heist', opp));
      } else if (item.kind === 'grocery_checkout') {
        this.openModal('roster');
      }
    });

    this.game.events.on('dojo-wrestler-altercation', (altercation: RovingAltercation) => {
      this.openModal('encounter', { altercation });
    });

    this.game.events.on('dojo-post-fight', (postFight: OverworldPostFightData) => {
      this.openModal('post_fight', { postFight });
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
      this.renderBattleUI();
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
      if (this.bagActive) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.handleBagPunch('left');
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.handleBagPunch('right');
        }
        return;
      }

      // Squat Rack 3-Lane Rhythm input
      if (this.squatActive) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.handleSquatLaneHit(0);
        } else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Space') {
          e.preventDefault();
          this.handleSquatLaneHit(1);
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.handleSquatLaneHit(2);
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
        const btns = Array.from(
          this.root.querySelectorAll<HTMLButtonElement>('.cmd-btn:not(:disabled)')
        );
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

  private getDojoScene(): DojoScene | undefined {
    return this.game.scene.getScene('DojoScene') as DojoScene | undefined;
  }

  private getBattleScene(): BattleScene | undefined {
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

  private async beginCareer(hero: WrestlerTemplate, stableName: string): Promise<void> {
    sound.playSfx('sfx_bell');
    await gameState.startDraftedGame(hero.id, stableName);
    gameState.saveCustomAppearance(hero.id, hero.appearance);
    this.trainWrestlerId = hero.id;
    gameState.screen = 'playing';
    gameState.startAutoSave();
    this.activeModal = 'none';
    const dojo = this.getDojoScene();
    dojo?.refreshPlayerSprite(true);
    dojo?.rebuildDojoScouts();
    dojo?.setModalOpen(false);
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
      | 'encounter'
      | 'post_fight'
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
      postFight?: OverworldPostFightData;
      infighting?: InfightingEvent;
    } = {}
  ): void {
    // Never let a roving NPC encounter interrupt an already-open menu/modal!
    if (kind === 'encounter' && this.activeModal !== 'none') {
      return;
    }
    this.stopAllMinigames();
    this.pendingExpelWarningId = null;
    this.activeModal = kind;
    this.modalPayload = payload;
    this.trainResultText = '';
    this.trainResultBad = false;
    if (!gameState.data.wrestlers[this.trainWrestlerId]) {
      this.trainWrestlerId = gameState.data.rosterIds[0];
    }
    this.getDojoScene()?.setModalOpen(true);
    this.renderOverworldHUD();
  }

  private tryOpenPendingDoubleCross(): boolean {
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

  private formatSentenceClock(secs: number): string {
    const s = Math.max(0, Math.ceil(secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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

  private stopAllMinigames(): void {
    this.bagActive = false;
    if (this.bagRaf) {
      cancelAnimationFrame(this.bagRaf);
      this.bagRaf = 0;
    }
    this.squatActive = false;
    if (this.squatRaf) {
      cancelAnimationFrame(this.squatRaf);
      this.squatRaf = 0;
    }
  }

  private isTouchOrNarrowViewport(): boolean {
    return (
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      window.innerWidth <= 860
    );
  }

  // --- Overworld HUD & Modals ---

  /** Tells the map how much of the screen the menus leave free, so nothing is hidden behind them. */
  private reportOverworldLayout(): void {
    const top = this.root.querySelector('.ow-top-stack')?.getBoundingClientRect().bottom ?? 0;
    const row = this.root.querySelector('.touch-controls-row, .ow-desktop-actions')?.getBoundingClientRect();
    const slot = this.root.querySelector('.stick-slot')?.getBoundingClientRect();
    const layout = {
      top: Math.ceil(top),
      bottom: Math.floor(slot?.top ?? row?.top ?? window.innerHeight),
    };
    const key = JSON.stringify(layout);
    if (key === this.lastOwLayout) return;
    this.lastOwLayout = key;
    this.game.events.emit('ow-ui-layout', layout);
  }

  renderOverworldHUD(): void {
    if (gameState.screen !== 'playing') return;

    if (this.activeModal === 'none' && this.tryOpenPendingDoubleCross()) {
      return;
    }

    if (this.activeModal !== 'none') {
      this.root.innerHTML = this.renderActiveModalHtml();
      startTalking(this.root);
      this.bindModalEvents();
      return;
    }

    const d = gameState.data;
    const muted = sound.isMuted();
    const useTouchUI = this.isTouchOrNarrowViewport();
    const rank = gameState.getPlayerRank();
    const latestNews = d.recentNews[0] ?? '';
    const curRoom = this.getDojoScene()?.getCurrentRoom() ?? d.currentRoom;

    const rooms: Array<{ id: OverworldRoomId; label: string }> = [
      { id: 'dojo', label: 'DOJO' },
      { id: 'arena', label: 'ARENA' },
      { id: 'streets', label: 'STREETS' },
      {
        id: 'jail',
        label: d.inJail
          ? 'JAIL (LOCKED)'
          : d.jailedRosterIds.length > 0
          ? `JAIL (${d.jailedRosterIds.length})`
          : 'JAIL',
      },
      { id: 'bank', label: 'BANK' },
      { id: 'grocery', label: 'GROCERY' },
    ];
    const roomBarHtml = rooms
      .map(
        (r) =>
          `<button class="room-pill ${curRoom === r.id ? 'active' : ''}" data-travel-room="${r.id}" ${
            d.inJail && r.id !== 'jail' ? 'disabled' : ''
          }>${r.label}</button>`
      )
      .join('');

    const wantedStars = d.wantedLevel > 0 ? '★'.repeat(d.wantedLevel) : '';
    const moral = gameState.getMoralityInfo();
    const equippedWpn = gameState.getEquippedWeapon();
    const dojoScene = this.getDojoScene();
    const pHp = dojoScene?.getPlayerHpInfo();
    const activeInfighting = dojoScene?.getActiveInfighting();
    const maxRoster = d.maxRosterSize || 4;
    const js = d.jailSentence;
    const jailClock = js ? this.formatSentenceClock(js.remainingSeconds) : '';

    // Contextual Interact Banner ONLY shown when standing near a station
    const interactHtml = this.proximityTarget && !useTouchUI
      ? `
        <div class="jrpg-box interact-bar">
          <div style="min-width:0">
            <div style="color:var(--gold);font-weight:700;font-size:16px">▸ ${this.proximityTarget.label}</div>
            <div style="color:#dce7ff;font-size:14px">${this.proximityTarget.sublabel}</div>
          </div>
          <button id="btn-interact-now" class="btn-retro primary hud-btn-sm">OPEN [Z]</button>
        </div>
      `
      : '';

    const wpnShortLabel = equippedWpn
      ? `${equippedWpn.def.name.split(' ')[0].toUpperCase()} (${equippedWpn.owned.durability})`
      : 'WPN / GRAB';

    let bottomControlsHtml = '';
    if (useTouchUI) {
      // Compact, non-overlapping Virtual D-pad (bottom-left) + Context-sensitive Action Pad (bottom-right)
      const rightPadHtml =
        d.inJail && js
          ? `
            <div class="touch-action-pad">
              <button id="btn-ow-cellmate" class="touch-act-btn act-gold span-2">CELLMATE</button>
              <button id="btn-ow-breakout" class="touch-act-btn act-primary span-2">BREAKOUT (${jailClock})</button>
            </div>
          `
          : `
            <div class="touch-action-pad">
              ${
                activeInfighting
                  ? `<button id="btn-ow-intervene" class="touch-act-btn act-primary span-2">⚠ INTERVENE</button>`
                  : this.proximityTarget
                  ? `<button id="btn-touch-interact" class="touch-act-btn act-gold span-2">OPEN ${this.proximityTarget.label}</button>`
                  : this.talkTarget
                  ? `<button id="btn-ow-talk" class="touch-act-btn act-gold span-2">TALK: ${this.talkTarget.name.split(' ')[0].toUpperCase()}</button>`
                  : ''
              }
              <button id="btn-ow-punch" class="touch-act-btn">PUNCH</button>
              <button id="btn-ow-kick" class="touch-act-btn act-cyan">KICK</button>
              <button id="btn-ow-weapon" class="touch-act-btn act-gold span-2">${wpnShortLabel}</button>
            </div>
          `;

      bottomControlsHtml = `
        <div class="touch-controls-row">
          <div class="stick-slot"></div>
          ${rightPadHtml}
        </div>
      `;
    } else {
      // Clean compact desktop action strip
      bottomControlsHtml = `
        <div class="ow-desktop-actions">
          ${
            d.inJail && js
              ? `<span class="jrpg-box" style="padding:8px 12px;font-size:15px;color:#ff8a93;font-weight:700;border-color:var(--crimson)">⛓ SENTENCE ${jailClock} (#${js.offenseNumber})</span>
                 <button id="btn-ow-cellmate" class="btn-retro gold hud-btn-sm">CELLMATE</button>
                 <button id="btn-ow-breakout" class="btn-retro primary hud-btn-sm">BREAKOUT / BAIL</button>`
              : `${
                  pHp && pHp.hp < pHp.maxHp
                    ? `<span class="jrpg-box" style="padding:8px 10px;font-size:15px;color:#ff8a93;font-weight:700">HP ${pHp.hp}/${pHp.maxHp}</span>`
                    : ''
                }
                ${
                  this.talkTarget && !this.proximityTarget
                    ? `<button id="btn-ow-talk" class="btn-retro gold hud-btn-sm">TALK TO ${this.talkTarget.name.split(' ')[0].toUpperCase()} [Z]</button>`
                    : ''
                }
                <button id="btn-ow-punch" class="btn-retro hud-btn-sm">PUNCH [J]</button>
                <button id="btn-ow-kick" class="btn-retro hud-btn-sm" style="border-color:var(--cyan)">KICK [K]</button>
                <button id="btn-ow-weapon" class="btn-retro hud-btn-sm" style="border-color:var(--gold)">${wpnShortLabel} [L]</button>
                ${
                  activeInfighting
                    ? `<button id="btn-ow-intervene" class="btn-retro primary hud-btn-sm">⚠ INTERVENE!</button>`
                    : ''
                }`
          }
        </div>
      `;
    }

    const tickerText =
      d.inJail && js
        ? `⛓ LOCKED IN CELL #2 (${jailClock}) — Talk to Cellmate, Attempt Breakout, or Pay Bail.`
        : Date.now() < this.newsShownUntil && latestNews
        ? latestNews
        : `NEXT: ${gameState.getNextObjectiveText()}`;

    const hudHtml = `
      <div class="ow-top-stack">
        <div class="hud-top-bar">
          <div class="jrpg-box hud-pill">
            <span class="hud-name">${d.champion ? '★ ' : ''}${d.stableName}</span>
            <span class="hud-stat"><span class="hud-stat-label">RANK</span>#${rank}</span>
            <span class="hud-stat"><span class="hud-gold">$${d.cash}</span></span>
            <span class="hud-stat"><span class="hud-stat-label pop-label">POP</span><span style="color:var(--cyan)">${d.popularity}</span></span>
            <span class="hud-stat hud-extra" title="Face & Heel Alignment">
              <span style="color:#2ed573;font-weight:700">F:${moral.face}</span>
              <span style="color:var(--muted)">/</span>
              <span style="color:#ff4757;font-weight:700">H:${moral.heel}</span>
            </span>
            <span class="hud-stat hud-extra"><span class="hud-stat-label">CREW</span>${gameState.getActiveRoster().length}/${maxRoster}</span>
            ${d.wantedLevel > 0 ? `<span class="wanted-badge">★${wantedStars}</span>` : ''}
            ${d.protectionMatches > 0 ? `<span class="badge-good">SEC x${d.protectionMatches}</span>` : ''}
          </div>
          <div class="hud-actions">
            <button id="btn-open-matches" class="btn-retro primary hud-btn-sm">MATCHES</button>
            <button id="btn-open-hub" class="btn-retro gold hud-btn-sm">MENU ☰</button>
            <button id="btn-toggle-mute" class="btn-retro hud-btn-sm" aria-label="Toggle Sound">${muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="room-nav-bar">${roomBarHtml}</div>
        ${tickerText ? `<div class="news-ticker">${tickerText}</div>` : ''}
      </div>
      <div class="ow-bottom-area">
        ${interactHtml}
        ${bottomControlsHtml}
      </div>
    `;
    // Rebuilding an unchanged HUD only costs frames and drops taps
    if (hudHtml === this.lastHudHtml && this.root.querySelector('.ow-top-stack')) return;
    this.lastHudHtml = hudHtml;
    const roomScroll = this.root.querySelector('.room-nav-bar')?.scrollLeft ?? 0;
    this.root.innerHTML = hudHtml;
    const roomBar = this.root.querySelector('.room-nav-bar');
    if (roomBar) roomBar.scrollLeft = roomScroll;

    this.reportOverworldLayout();

    document.getElementById('btn-ow-cellmate')?.addEventListener('click', () => {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      this.openModal('jail_cellmate');
    });
    document.getElementById('btn-ow-breakout')?.addEventListener('click', () => {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      this.openModal('jail_desk');
    });
    // These act on touch-down: the HUD can redraw mid-tap, and a click would be lost with the old button
    document.getElementById('btn-ow-talk')?.addEventListener('pointerdown', () => {
      sound.unlock();
      this.getDojoScene()?.talkToNearest();
    });
    document.getElementById('btn-ow-punch')?.addEventListener('pointerdown', () => {
      sound.unlock();
      this.getDojoScene()?.performOverworldAttack('punch');
    });
    document.getElementById('btn-ow-kick')?.addEventListener('pointerdown', () => {
      sound.unlock();
      this.getDojoScene()?.performOverworldAttack('kick');
    });
    document.getElementById('btn-ow-weapon')?.addEventListener('pointerdown', () => {
      sound.unlock();
      this.getDojoScene()?.performOverworldAttack('weapon');
    });
    document.getElementById('btn-ow-intervene')?.addEventListener('click', () => {
      sound.unlock();
      const inf = this.getDojoScene()?.getActiveInfighting();
      if (inf) {
        this.openModal('infighting', { infighting: inf });
      }
    });
    document.getElementById('btn-touch-interact')?.addEventListener('pointerdown', () => {
      sound.unlock();
      this.getDojoScene()?.triggerNearestInteract();
    });

    // Stop pointerdown on HUD buttons from leaking through to Phaser canvas walk/click handlers
    this.root.querySelectorAll<HTMLElement>('button, .jrpg-box, .room-nav-bar').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-travel-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playSfx('sfx_menu_confirm');
        const room = btn.dataset.travelRoom as OverworldRoomId;
        this.getDojoScene()?.switchRoom(room);
        this.renderOverworldHUD();
      });
    });

    document.getElementById('btn-open-matches')?.addEventListener('click', () => {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      this.openModal('matches');
    });
    document.getElementById('btn-open-hub')?.addEventListener('click', () => {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      this.openModal('roster');
    });
    document.getElementById('btn-toggle-mute')?.addEventListener('click', () => {
      sound.unlock();
      sound.toggleMute();
      this.renderOverworldHUD();
    });
    document.getElementById('btn-interact-now')?.addEventListener('click', () => {
      sound.unlock();
      this.getDojoScene()?.triggerNearestInteract();
    });
  }

  private renderHubTabsHtml(
    active: 'roster' | 'goals' | 'rankings' | 'managers' | 'closet' | 'styles'
  ): string {
    const tabs: Array<{
      id: 'roster' | 'goals' | 'rankings' | 'managers' | 'closet' | 'styles';
      label: string;
    }> = [
      { id: 'roster', label: 'STABLE & SHOP' },
      { id: 'goals', label: 'GOALS' },
      { id: 'rankings', label: 'RANKINGS' },
      { id: 'managers', label: 'MANAGERS' },
      { id: 'closet', label: 'CLOSET' },
      { id: 'styles', label: '12 STYLES' },
    ];
    return `
      <div class="hub-tabs" role="tablist">
        ${tabs
          .map(
            (t) =>
              `<button class="hub-tab ${active === t.id ? 'active' : ''}" data-hub-tab="${t.id}" role="tab" aria-selected="${active === t.id ? 'true' : 'false'}">${t.label}</button>`
          )
          .join('')}
      </div>
    `;
  }

  private renderActiveModalHtml(): string {
    if (this.activeModal === 'matches') {
      const d = gameState.data;
      const tiers: Array<{ tier: TitleTier; label: string; minParty: number }> = [
        { tier: 'singles', label: 'SINGLES BELT (1v1)', minParty: 1 },
        { tier: 'tag', label: 'DUOS BELTS (2v2)', minParty: 2 },
        { tier: 'trios', label: 'TRIOS BELTS (3v3)', minParty: 3 },
      ];

      const titleCards = tiers
        .map(({ tier, label, minParty }) => {
          const held = d.titles[tier];
          const shot = d.titleShots[tier];
          const holder = gameState.getTitleHolder(tier);
          const bribeCost = TITLE_BRIBE_COST[tier];
          const popReq = TITLE_POPULARITY_REQ[tier];
          const enoughParty = gameState.getActiveRoster().length >= minParty;
          const canBribe = d.cash >= bribeCost;
          const defenderStable = holder.stable;
          const eligibleDefenders = defenderStable
            ? gameState.getAvailableMembersForStable(defenderStable).length
            : d.rivalStables.some((s) => gameState.getAvailableMembersForStable(s).length >= minParty)
            ? minParty
            : 0;
          const defendersReady = eligibleDefenders >= minParty;

          return `
            <div class="jrpg-card ${held ? 'active-card' : !shot && !canBribe ? 'disabled-card' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span class="card-title">${label}</span>
                <span style="font-size:15px;color:${held ? 'var(--emerald)' : 'var(--gold)'}">${held ? 'CHAMPION!' : `HOLDER: ${holder.name}`}</span>
              </div>
              <div class="card-meta">Earn shot at <strong>${popReq} Popularity</strong> (You: ${d.popularity}) OR bribe promoter.</div>
              ${
                held
                  ? `<button class="btn-retro gold" data-title-match="${tier}" ${enoughParty && defendersReady ? '' : 'disabled'}>${!defendersReady ? 'NO ELIGIBLE CHALLENGERS' : 'DEFEND BELT'}</button>`
                  : shot
                  ? `<button class="btn-retro primary" data-title-match="${tier}" ${enoughParty && defendersReady ? '' : 'disabled'}>${!enoughParty ? `NEED ${minParty} WRESTLERS` : !defendersReady ? `DEFENDERS JAILED (${eligibleDefenders}/${minParty})` : 'FIGHT FOR TITLE!'}</button>`
                  : `<button class="btn-retro" data-bribe-tier="${tier}" ${canBribe ? '' : 'disabled'}>${canBribe ? `BRIBE PROMOTER ($${bribeCost})` : `NOT ENOUGH CASH ($${bribeCost})`}</button>`
              }
            </div>
          `;
        })
        .join('');

      const rivalCards = d.rivalStables
        .slice(0, 4)
        .map((st) => {
          const rank = gameState.getRankings().find((r) => r.id === st.id)?.rank ?? 1;
          const availCount = gameState.getAvailableMembersForStable(st).length;
          return `
            <div class="jrpg-card ${availCount === 0 ? 'disabled-card' : ''}">
              <div style="display:flex;justify-content:space-between;gap:6px">
                <span class="card-title">RK ${rank} ${st.name}</span>
                <span style="font-size:15px;color:var(--cyan)">${st.wins}W-${st.losses}L • ${availCount} READY</span>
              </div>
              <div class="card-meta">${availCount === 0 ? 'All members are currently jailed/unavailable.' : 'Free Entry • 1v1, 2v2 or 3v3, based on who is ready. First fall wins.'}</div>
              <button class="btn-retro primary" data-fight-stable="${st.id}" ${availCount === 0 ? 'disabled' : ''}>${availCount === 0 ? 'UNAVAILABLE (JAILED)' : 'FIGHT (FREE ENTRY)'}</button>
            </div>
          `;
        })
        .join('');

      const hardcoreFee = 120;
      const cageFee = 150;
      const h1v2Fee = 125;
      const h2v3Fee = 180;
      const canHardcore = d.cash >= hardcoreFee;
      const canCage = d.cash >= cageFee;
      const canH1v2 = d.cash >= h1v2Fee;
      const canElimination =
        gameState.getActiveRoster().length >= 2 &&
        d.rivalStables.some((s) => gameState.getAvailableMembersForStable(s).length >= 2);
      const canH2v3 = d.cash >= h2v3Fee && d.rosterIds.length >= 2;

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">RING BOOKINGS & TITLE TIERS</h2>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button id="btn-ring-drills" class="btn-retro gold hud-btn-sm">RING DRILLS</button>
                <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
              </div>
            </div>
            ${
              d.battleRoyalAvailable
                ? `
              <div class="jrpg-card active-card" style="border-color:#ff4757">
                <div class="card-title" style="color:#ffd447">★ SPECIAL EVENT: 20-MAN GAUNTLET! ★</div>
                <div class="card-meta">20 random wrestlers enter one at a time! You're only out over the top rope. <strong>THROW THEM OUT</strong> for massive cash & a free Title Shot!</div>
                <button id="btn-start-gauntlet" class="btn-retro primary">ENTER GAUNTLET! (FREE)</button>
              </div>
            `
                : ''
            }
            <div class="modal-title" style="font-size:16px">CHAMPIONSHIP TIERS (POPULARITY: ${d.popularity} | CASH: $${d.cash})</div>
            <div class="card-grid">${titleCards}</div>
            <div class="jrpg-card ${canHardcore ? '' : 'disabled-card'}" style="border-color:#ff4757">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <div>
                  <div class="card-title" style="color:#ff8a93">SPECIAL STIPULATION: HARDCORE NO-DQ MATCH</div>
                  <div class="card-meta">Entry Fee: <strong>$${hardcoreFee}</strong> • Win Purse: <strong style="color:var(--gold)">$265</strong> • Weapons 100% LEGAL with zero DQ risk!</div>
                </div>
                <button id="btn-start-hardcore" class="btn-retro primary" ${canHardcore ? '' : 'disabled'}>${canHardcore ? `ENTER HARDCORE ($${hardcoreFee})` : `NOT ENOUGH CASH ($${hardcoreFee})`}</button>
              </div>
            </div>
            <div class="jrpg-card ${canCage ? '' : 'disabled-card'}" style="border-color:#cbd5e8">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <div>
                  <div class="card-title" style="color:#cbd5e8">SPECIAL STIPULATION: STEEL CAGE MATCH</div>
                  <div class="card-meta">Entry Fee: <strong>$${cageFee}</strong> • Win Purse: <strong style="color:var(--gold)">$280</strong> • Win by pin, tap-out or <strong>climbing out</strong>!</div>
                </div>
                <button id="btn-start-steel-cage" class="btn-retro primary" ${canCage ? '' : 'disabled'}>${canCage ? `ENTER STEEL CAGE ($${cageFee})` : `NOT ENOUGH CASH ($${cageFee})`}</button>
              </div>
            </div>
            <div class="jrpg-card ${canElimination ? '' : 'disabled-card'}" style="border-color:var(--cyan)">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <div>
                  <div class="card-title" style="color:var(--cyan)">ELIMINATION MATCH</div>
                  <div class="card-meta">Free Entry • 2v2 or 3v3 • <strong>Beat every rival</strong>. Each fall removes one wrestler.</div>
                </div>
                <button id="btn-start-elimination" class="btn-retro primary" ${canElimination ? '' : 'disabled'}>${canElimination ? 'ENTER ELIMINATION (FREE)' : d.rosterIds.length < 2 ? 'NEED 2 WRESTLERS' : 'NO RIVAL TEAM READY'}</button>
              </div>
            </div>
            <div class="jrpg-card ${canH1v2 || canH2v3 ? '' : 'disabled-card'}" style="border-color:var(--gold)">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                <div>
                  <div class="card-title" style="color:var(--gold)">HANDICAP MATCHES (OUTNUMBERED!)</div>
                  <div class="card-meta">1v2 Fee: <strong>$${h1v2Fee}</strong> (Purse $250) • 2v3 Fee: <strong>$${h2v3Fee}</strong> (Purse $360, needs 2+ crew). First fall wins.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button id="btn-start-handicap-1v2" class="btn-retro gold" ${canH1v2 ? '' : 'disabled'}>${canH1v2 ? `1v2 HANDICAP ($${h1v2Fee})` : `NOT ENOUGH CASH ($${h1v2Fee})`}</button>
                  <button id="btn-start-handicap-2v3" class="btn-retro primary" ${canH2v3 ? '' : 'disabled'}>${d.rosterIds.length < 2 ? 'NEED 2 WRESTLERS' : canH2v3 ? `2v3 HANDICAP ($${h2v3Fee})` : `NOT ENOUGH CASH ($${h2v3Fee})`}</button>
                </div>
              </div>
            </div>
            <div class="modal-title" style="font-size:16px;margin-top:4px">RANKED RIVAL STABLES</div>
            <div class="card-grid">${rivalCards}</div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'managers') {
      const d = gameState.data;
      const managerCards = MANAGERS.map((m) => {
        const hired = d.hiredManagerIds.includes(m.id);
        const active = d.activeManagerId === m.id;
        const canAfford = d.cash >= m.hireCost;
        return `
          <div class="jrpg-card ${active ? 'active-card' : ''}" style="border-left:4px solid ${m.accentColor}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="card-title" style="color:${m.accentColor}">${m.name}</span>
              <span style="font-size:15px;color:var(--muted)">${m.title}</span>
            </div>
            <div style="font-size:15px;color:var(--emerald)"><strong>BONUS:</strong> ${m.bonusText}</div>
            <div style="font-size:15px;color:#ff8a93"><strong>DRAWBACK:</strong> ${m.drawbackText}</div>
            ${
              active
                ? `<button class="btn-retro" data-set-manager="none">FIRE / RIDE SOLO</button>`
                : `<button class="btn-retro ${hired ? 'gold' : 'primary'}" data-set-manager="${m.id}" ${!hired && !canAfford ? 'disabled' : ''}>
                    ${hired ? 'ACTIVATE MANAGER' : `HIRE MANAGER ($${m.hireCost})`}
                  </button>`
            }
          </div>
        `;
      }).join('');

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title" style="color:#f3d9fa">MANAGERS LOUNGE ($${d.cash})</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            ${this.renderHubTabsHtml('managers')}
            <div class="hub-body">
              <div class="card-meta" style="color:var(--text)">
                Hire a Ringside Manager for massive gameplay perks — each comes with a strategic drawback!
              </div>
              <div class="card-grid">${managerCards}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'arrested') {
      const d = gameState.data;
      const js = d.jailSentence;
      const ownBail = 40 + d.wantedLevel * 15;
      const cmName = js ? WRESTLER_TEMPLATES[js.cellmateId]?.name ?? 'Cellmate' : 'Cellmate';
      const clock = js ? this.formatSentenceClock(js.remainingSeconds) : '03:00';
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:560px;text-align:center;border-color:var(--crimson)">
            <h2 class="modal-title" style="color:var(--crimson)">YOU HAVE BEEN PUT IN JAIL!!</h2>
            <div class="card-meta" style="font-size:16px;color:var(--text)">
              <strong>${js?.reason ?? 'Arrested by County Police!'}</strong><br/>
              You are now locked inside <strong>Cell #2</strong> with cellmate <strong style="color:var(--gold)">${cmName}</strong>!
            </div>
            <div class="jrpg-card active-card" style="text-align:left">
              <div class="stat-row"><span>OFFENSE # (FIBONACCI)</span><strong style="color:var(--gold)">#${js?.offenseNumber ?? 1} (${js?.baseMinutes ?? 3} min base)</strong></div>
              <div class="stat-row"><span>BABYFACE / MORALITY BUFF</span><strong style="color:var(--emerald)">${js && js.reductionPct > 0 ? `-${js.reductionPct}% SENTENCE TIME!` : '0% (Raise Face Meter for reductions!)'}</strong></div>
              <div class="stat-row"><span>REMAINING SENTENCE</span><strong style="color:#ff8a93">${clock}</strong></div>
            </div>
            <div style="font-size:14px;color:var(--muted)">
              Talk to your cellmate to make a friend or enemy, attempt a Breakout (Cop Wrestlers will confront you!), serve your sentence, or Pay Bail anytime.
            </div>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              <button id="btn-pay-own-bail" class="btn-retro gold">PAY BAIL ($${Math.min(d.cash, ownBail)})</button>
              <button id="btn-attempt-breakout" class="btn-retro primary">ATTEMPT BREAKOUT! (COP WRESTLERS)</button>
              <button id="btn-enter-cell" class="btn-retro">ENTER CELL #2</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'jail_cellmate') {
      const js = gameState.data.jailSentence;
      const cmTpl = js ? WRESTLER_TEMPLATES[js.cellmateId] ?? ALL_WRESTLER_LIST[12] : ALL_WRESTLER_LIST[12];
      const status = js?.cellmateStatus ?? 'neutral';
      const feeling = status === 'friend' ? 'Your friend' : status === 'enemy' ? 'Hates you' : 'Not sure about you';
      return talkHtml({
        who: cmTpl,
        about: `Your cellmate • ${feeling}`,
        says:
          status === 'friend'
            ? "We're tight now, champ. Need backup in here, I got you."
            : status === 'enemy'
              ? "Keep looking at me like that and we're throwing hands right on this concrete!"
              : 'New meat in Cell 2, huh? You gonna be cool, or we got a problem?',
        buttons: `
          <button id="btn-cellmate-befriend" class="btn-retro gold">Share snacks and talk wrestling<small>He likes you more, +3 face</small></button>
          <button id="btn-cellmate-antagonize" class="btn-retro">Shove him off his bunk<small>He likes you less, +4 heel</small></button>
          <button id="btn-cellmate-fight" class="btn-retro primary">Fight him right here</button>
          <button id="btn-close-modal" class="btn-retro">Leave him alone</button>`,
      });
    }

    if (this.activeModal === 'cop_confrontation') {
      const d = gameState.data;
      const ownBail = 40 + d.wantedLevel * 15;
      const bribeCost = 65 + d.wantedLevel * 20;
      const cmName = d.jailSentence
        ? WRESTLER_TEMPLATES[d.jailSentence.cellmateId]?.name ?? 'your cellmate'
        : 'an inmate';
      return talkHtml({
        who: gameState.getCopTemplate(),
        name: 'Officer Ironclad',
        about: 'County Police',
        says: "Trying to break out, tough guy? We'll let you walk early, if you do something for us.",
        buttons: `
          <button id="btn-cop-match" class="btn-retro primary">Beat you both in a match<small>Win and you walk free</small></button>
          <button id="btn-cop-bribe" class="btn-retro gold" ${d.cash >= bribeCost ? '' : 'disabled'}>Slip him $${bribeCost}<small>You walk free, +10 heel</small></button>
          <button id="btn-cop-prison-hit" class="btn-retro">Beat up ${cmName} for them<small>Win and you walk free, +12 heel</small></button>
          <button id="btn-pay-own-bail" class="btn-retro">Pay bail, $${Math.min(d.cash, ownBail)}</button>
          <button id="btn-close-modal" class="btn-retro">Back to my cell</button>`,
      });
    }

    if (this.activeModal === 'jail_desk') {
      const d = gameState.data;
      const js = d.jailSentence;
      const ownBail = 40 + d.wantedLevel * 15;
      const allyBail = 50 + d.wantedLevel * 15;
      const warrantCost = d.wantedLevel * 45;
      const wantedStars = d.wantedLevel > 0 ? '★'.repeat(d.wantedLevel) : 'NONE (0/5)';
      const sentenceClock = js ? this.formatSentenceClock(js.remainingSeconds) : '00:00';
      const faceRed = gameState.getMoralitySentenceReductionPct();

      const lockedAlliesHtml =
        d.jailedRosterIds.length > 0
          ? `<div class="jrpg-card" style="border-color:var(--crimson);text-align:left">
              <div class="card-title" style="color:#ff8a93">LOCKED STABLEMATES (${d.jailedRosterIds.length})</div>
              ${d.jailedRosterIds
                .map((id) => {
                  const tpl = WRESTLER_TEMPLATES[id];
                  return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0;border-top:1px solid rgba(255,255,255,0.1)">
                    <div>
                      <strong style="color:var(--gold)">${tpl?.name ?? id}</strong>
                      <div style="font-size:14px;color:var(--muted)">Locked in cell — unavailable for matches until freed!</div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <button class="btn-retro gold hud-btn-sm" data-bail-ally="${id}" ${d.cash >= allyBail ? '' : 'disabled'} title="Safe release with no extra Wanted Heat">PAY BAIL ($${allyBail})</button>
                      <button class="btn-retro primary hud-btn-sm" data-riot-ally="${id}" title="FREE bust-out brawl vs Riot Guards! Win: +15 Loyalty & +1 Heat. Lose: +2 Heat & Lockdown!">JAILBREAK RIOT! ($0)</button>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
          : '';

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:620px;text-align:center">
            <div class="modal-header">
              <h2 class="modal-title" style="color:var(--gold)">COUNTY JAIL — ${d.inJail ? 'CELL #2 LOCKDOWN' : 'WARDEN & RIOT DESK'}</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            <div class="jrpg-card" style="display:flex;flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;text-align:left">
              <div>
                <div style="font-size:15px;color:var(--muted)">POLICE HEAT / WANTED LEVEL • FACE REDUCTION BUFF: -${faceRed}%</div>
                <div style="font-size:16px;font-weight:700;color:${d.wantedLevel > 0 ? '#ff6b6b' : 'var(--emerald)'}">${wantedStars}</div>
                <div style="font-size:14px;color:var(--muted)">Fibonacci sentences scale 3m → 5m → 8m → 13m → 21m per offense. High Face Meter cuts sentence time!</div>
              </div>
              ${
                d.wantedLevel > 0
                  ? `<button id="btn-clear-warrant" class="btn-retro gold hud-btn-sm" ${d.cash >= warrantCost ? '' : 'disabled'}>CLEAR WARRANT ($${warrantCost})</button>`
                  : `<span class="badge-good">CLEAN RECORD</span>`
              }
            </div>
            ${lockedAlliesHtml}
            ${
              d.inJail
                ? `<div class="jrpg-card active-card" style="text-align:left;border-color:var(--crimson)">
                    <div class="stat-row"><span>ACTIVE SENTENCE (OFFENSE #${js?.offenseNumber ?? 1})</span><strong style="color:#ff8a93">${sentenceClock}</strong></div>
                    <div class="stat-row"><span>BASE FIBONACCI / MORALITY BUFF</span><span style="color:var(--emerald)">${js?.baseMinutes ?? 3}m base (${js?.reductionPct ?? 0}% Face Reduction)</span></div>
                  </div>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
                    <button id="btn-pay-own-bail" class="btn-retro gold">PAY BAIL ($${Math.min(d.cash, ownBail)})</button>
                    <button id="btn-attempt-breakout" class="btn-retro primary">ATTEMPT BREAKOUT! (COP WRESTLERS)</button>
                    <button id="btn-jailbreak-brawl" class="btn-retro">JAILBREAK RIOT ($0)</button>
                  </div>`
                : `<div class="card-meta" style="font-size:16px;color:var(--text)">
                    Click any wrestler behind the iron bars in <strong>Cells #1–#3</strong> to either <strong>Pay Bail (Safe)</strong> or trigger a <strong>Jailbreak Riot ($0 Free)</strong> to bust them out!
                  </div>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
                    <button id="btn-jailbreak-brawl" class="btn-retro primary">START CELLBLOCK JAILBREAK RIOT!</button>
                    <button id="btn-cellblock-exhibition" class="btn-retro">1v1 CELLBLOCK BRAWL ($135)</button>
                  </div>`
            }
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'closet') {
      const d = gameState.data;
      const colorCards = TEAM_COLOR_SCHEMES.map((c) => {
        const owned = d.unlockedColors.includes(c.id);
        const equipped = d.teamColorId === c.id;
        const canAfford = d.cash >= c.cost;
        return `
          <div class="jrpg-card ${equipped ? 'active-card' : ''}" style="border-left:5px solid ${c.accentColor}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="card-title" style="color:${c.accentColor}">${c.name}</span>
              <span style="font-size:15px;color:${equipped ? 'var(--emerald)' : 'var(--muted)'}">${equipped ? 'EQUIPPED' : owned ? 'OWNED' : `$${c.cost}`}</span>
            </div>
            <button class="btn-retro ${equipped ? 'gold' : ''}" data-pick-color="${c.id}" ${!owned && !canAfford ? 'disabled' : ''}>
              ${equipped ? 'ACTIVE SCHEME' : owned ? 'EQUIP COLORS' : `UNLOCK ($${c.cost})`}
            </button>
          </div>
        `;
      }).join('');

      const outfitCards = TEAM_OUTFITS.map((o) => {
        const owned = d.unlockedOutfits.includes(o.id);
        const equipped = d.teamOutfitId === o.id;
        const canAfford = d.cash >= o.cost;
        return `
          <div class="jrpg-card ${equipped ? 'active-card' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="card-title">${o.name}</span>
              ${o.popularityBonus > 0 ? `<span class="badge-good">+${o.popularityBonus} POP</span>` : ''}
            </div>
            <div class="card-meta">${o.tagline}</div>
            <button class="btn-retro ${equipped ? 'gold' : ''}" data-pick-outfit="${o.id}" ${!owned && !canAfford ? 'disabled' : ''}>
              ${equipped ? 'EQUIPPED' : owned ? 'WEAR OUTFIT' : `BUY OUTFIT ($${o.cost})`}
            </button>
          </div>
        `;
      }).join('');

      const upgradeCards = CLOSET_UPGRADES.map((u) => {
        const owned = d.purchasedClosetUpgrades.includes(u.id);
        const canAfford = d.cash >= u.cost;
        return `
          <div class="jrpg-card ${owned ? 'active-card' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <span class="card-title">${u.name}</span>
              <span class="badge-good">+${u.popularityBonus} POP</span>
            </div>
            <div class="card-meta">${u.description}</div>
            <button class="btn-retro ${owned ? '' : canAfford ? 'primary' : ''}" data-buy-closet="${u.id}" ${owned || !canAfford ? 'disabled' : ''}>
              ${owned ? 'OWNED & ACTIVE ★' : `BUY UPGRADE ($${u.cost})`}
            </button>
          </div>
        `;
      }).join('');

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">TEAM CLOSET & GEAR ($${d.cash})</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            ${this.renderHubTabsHtml('closet')}
            <div class="hub-body">
              <div class="card-meta" style="color:var(--text)">
                CASH: <strong style="color:var(--gold)">$${d.cash}</strong> &nbsp;|&nbsp; POPULARITY: <strong style="color:var(--cyan)">${d.popularity}</strong> &nbsp;|&nbsp; Customize your stable's gear & buy flashy entrance upgrades!
              </div>
              <div class="modal-title" style="font-size:16px">TEAM COLOR SCHEME (DOJO & RING)</div>
              <div class="card-grid">${colorCards}</div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">STABLE OUTFIT / THEME</div>
              <div class="card-grid">${outfitCards}</div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">ENTRANCE UPGRADES (+POPULARITY)</div>
              <div class="card-grid">${upgradeCards}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'styles') {
      const styleCards = ALL_WRESTLING_STYLES.map((s) => {
        const col = STYLE_COLORS[s];
        const m = getStyleMatchups(s);
        return `
          <div class="jrpg-card" style="border-left:4px solid ${col.border}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <span class="card-title" style="color:${col.text}">${s.toUpperCase()}</span>
              ${renderStyleBadgesHtml([s])}
            </div>
            <div style="font-size:14px;color:var(--emerald)"><strong>2x SUPER:</strong> ${m.strong.length > 0 ? m.strong.join(', ') : 'None'}</div>
            <div style="font-size:14px;color:#ffa94d"><strong>0.5x RESIST:</strong> ${m.weak.length > 0 ? m.weak.join(', ') : 'None'}</div>
            ${m.immune.length > 0 ? `<div style="font-size:14px;color:#94a3b8"><strong>0x IMMUNE:</strong> ${m.immune.join(', ')}</div>` : ''}
          </div>
        `;
      }).join('');

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">12-STYLE TYPE CHART</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            ${this.renderHubTabsHtml('styles')}
            <div class="hub-body">
              <div class="card-meta" style="color:var(--text)">
                Dual-style wrestlers stack multipliers (up to <strong style="color:var(--gold)">4x Quad Effective</strong> or <strong style="color:#94a3b8">0x Immune</strong>)!
              </div>
              <div class="style-chart-grid">${styleCards}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'rankings') {
      const rankings = gameState.getRankings();
      if (!this.inspectedStableId || !rankings.some((r) => r.id === this.inspectedStableId)) {
        const defaultEntry =
          rankings.find((r) => r.isPlayer && r.managerId) ??
          rankings.find((r) => Boolean(r.managerId)) ??
          rankings[0];
        this.inspectedStableId = defaultEntry?.id ?? null;
      }

      const inspected = rankings.find((r) => r.id === this.inspectedStableId) ?? rankings[0];
      const inspectedMgr = inspected?.managerId
        ? MANAGERS.find((m) => m.id === inspected.managerId) ?? null
        : null;
      const isPlayerUsingInspectedMgr =
        Boolean(inspectedMgr) && gameState.data.activeManagerId === inspectedMgr?.id;

      const inspectorPills = rankings
        .map((r) => {
          const hasMgr = Boolean(r.managerId);
          return `<button class="inspect-pill ${r.id === inspected?.id ? 'active' : ''}" data-inspect-stable="${r.id}">#${r.rank} ${r.name}${hasMgr ? ' ★' : ''}</button>`;
        })
        .join('');

      const inspectorHtml = inspected
        ? `
          <div class="mgr-inspector">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <div style="font-size:14px;color:#e5b8ff;letter-spacing:0.8px;font-weight:700">MANAGER BUFFS & DRAWBACKS INSPECTOR</div>
                <div style="font-size:16px;font-weight:700;color:${inspected.accentColor}">
                  #${inspected.rank} ${inspected.name}${inspected.isPlayer ? ' (YOUR STABLE)' : ''} —
                  ${
                    inspectedMgr
                      ? `<span style="color:${inspectedMgr.accentColor}">${inspectedMgr.name}</span> <span style="font-size:15px;color:var(--muted)">(${inspectedMgr.title})</span>`
                      : `<span style="color:var(--muted)">No Ringside Manager (Riding Solo)</span>`
                  }
                </div>
              </div>
              ${
                inspectedMgr
                  ? isPlayerUsingInspectedMgr
                    ? `<span class="badge-good">ACTIVE ON YOUR STABLE</span>`
                    : `<button id="btn-jump-managers-inline" class="btn-retro hud-btn-sm" style="border-color:#da77f2;color:#f3d9fa">HIRE IN LOUNGE ($${inspectedMgr.hireCost})</button>`
                  : inspected.isPlayer
                  ? `<button id="btn-jump-managers-inline" class="btn-retro gold hud-btn-sm">HIRE A MANAGER</button>`
                  : ''
              }
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">${inspectorPills}</div>
            ${
              inspectedMgr
                ? `<div class="inspector-grid">
                    <div class="inspector-buff">
                      <div style="font-weight:700;color:var(--emerald);margin-bottom:4px">▲ EXACT BUFFS</div>
                      <div>${inspectedMgr.bonusText}</div>
                    </div>
                    <div class="inspector-drawback">
                      <div style="font-weight:700;color:#ff8a93;margin-bottom:4px">▼ EXACT DRAWBACKS</div>
                      <div>${inspectedMgr.drawbackText}</div>
                    </div>
                  </div>`
                : `<div class="card-meta" style="color:#dce7ff">
                    <strong>${inspected.name}</strong> currently competes without a ringside manager (no manager buffs or drawbacks active). Select any stable marked with <strong>★</strong> above to inspect their Manager's exact buffs and drawbacks!
                  </div>`
            }
          </div>
        `
        : '';

      const rows = rankings
        .map((r) => {
          const mgr = r.managerId ? MANAGERS.find((m) => m.id === r.managerId) : null;
          const isSel = r.id === inspected?.id;
          return `
          <tr class="${r.isPlayer ? 'rank-row-player' : ''}" style="${isSel ? 'outline:2px solid #da77f2' : ''}">
            <td>#${r.rank}</td>
            <td style="color:${r.accentColor};font-weight:700">${r.name}${r.isPlayer ? ' (YOU)' : ''}</td>
            <td>${r.wins}W-${r.losses}L</td>
            <td>${r.rankPoints}</td>
            <td>
              <button class="inspect-pill ${isSel ? 'active' : ''}" data-inspect-stable="${r.id}" title="Inspect ${r.name}'s Manager buffs & drawbacks">
                ${mgr ? `${mgr.name.split(' ').slice(-1)[0]} 🔍` : 'None'}
              </button>
            </td>
            <td>${r.titlesHeld.length > 0 ? r.titlesHeld.map((t) => t.toUpperCase()).join(', ') : '—'}</td>
          </tr>
        `;
        })
        .join('');

      const stableRosterCards = rankings
        .map((r) => {
          const mgr = r.managerId ? MANAGERS.find((m) => m.id === r.managerId) : null;
          const isSel = r.id === inspected?.id;
          const membersHtml = r.memberIds
            .map((mid, idx) => {
              const tpl = WRESTLER_TEMPLATES[mid];
              if (!tpl) return '';
              return `<div style="font-size:14px;color:#dce7ff;display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.06)">
                <span>${idx === 0 ? '★ ' : '• '}<strong>${tpl.name}</strong> (${tpl.heightLabel})</span>
                <span style="color:var(--muted)">${tpl.archetype}</span>
              </div>`;
            })
            .join('');
          return `
            <div class="jrpg-card ${r.isPlayer || isSel ? 'active-card' : ''}" style="border-left:4px solid ${r.accentColor}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span class="card-title" style="color:${r.accentColor}">#${r.rank} ${r.name}${r.isPlayer ? ' (YOU)' : ''}</span>
                <span style="font-size:14px;color:var(--cyan)">${r.wins}W-${r.losses}L</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:14px;color:#f3d9fa">
                <span><strong>MANAGER:</strong> ${mgr ? `${mgr.name} (${mgr.title})` : '<span style="color:var(--muted)">None</span>'}</span>
                <button class="inspect-pill ${isSel ? 'active' : ''}" data-inspect-stable="${r.id}">INSPECT MGR</button>
              </div>
              <div style="margin-top:2px">${membersHtml}</div>
            </div>
          `;
        })
        .join('');

      const newsItems = gameState.data.recentNews
        .map((n) => `<div style="font-size:15px;color:#d6e6ff;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.08)">• ${n}</div>`)
        .join('');

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">RANKINGS & STABLES</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            ${this.renderHubTabsHtml('rankings')}
            <div class="hub-body">
              <div class="modal-title" style="font-size:16px;margin-bottom:4px">PHYSICAL CHAMPIONSHIPS</div>
              ${renderChampionshipsBoardHtml()}
              ${inspectorHtml}
              <div class="table-scroll">
                <table class="rank-table">
                  <thead><tr><th>RK</th><th>STABLE</th><th>REC</th><th>PTS</th><th>MANAGER</th><th>TITLES</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">ALL STABLES — ROSTERS & MANAGERS</div>
              <div class="card-grid">${stableRosterCards}</div>
              <div class="jrpg-card">
                <div class="card-title">OVERWORLD FEED</div>
                ${newsItems}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'inspector' && this.modalPayload.inspectWrestlerId) {
      const targetId = this.modalPayload.inspectWrestlerId;
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:640px">
            <div class="modal-header">
              <h2 class="modal-title">WRESTLER INSPECTOR</h2>
              <div style="display:flex;gap:6px">
                <button id="btn-inspector-back" class="btn-retro hud-btn-sm">BACK</button>
                <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
              </div>
            </div>
            ${renderWrestlerInspectorHtml(targetId)}
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'train') {
      return this.renderTrainingModalHtml();
    }

    if (this.activeModal === 'roster') {
      const d = gameState.data;
      const maxRoster = d.maxRosterSize || 4;
      const salaryPct = Math.round((d.salaryMultiplier || 1.0) * 100);
      const rosterCards = gameState
        .getAllRoster()
        .map((w, idx) => {
          const tpl = WRESTLER_TEMPLATES[w.id] ?? ALL_WRESTLER_LIST[0];
          const isLocked = gameState.isWrestlerJailed(w.id);
          const hasBelt = gameState.isWrestlerChampion(w.id);
          const loyaltyColor = w.loyalty >= 75 ? 'var(--emerald)' : w.loyalty < 45 ? 'var(--crimson)' : 'var(--gold)';
          return `
            <div class="jrpg-card ${idx === 0 ? 'active-card' : ''}" style="${isLocked ? 'border-color:var(--crimson)' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span class="card-title">${idx + 1}. ${tpl.name} (${tpl.heightLabel})${hasBelt ? ' ★BELT' : ''}</span>
                <span style="color:var(--cyan);font-size:16px">${isLocked ? '<span class="badge-danger">IN JAIL</span>' : `LV ${w.level}`}</span>
              </div>
              <div style="margin:2px 0">${renderStyleBadgesHtml(tpl.styles)}</div>
              <div class="stat-row"><span>HP / STA</span><span>${w.maxHp} / ${w.maxSta}</span></div>
              <div class="stat-row"><span>STR / GRP</span><span>${w.strike} / ${w.grapple}</span></div>
              <div class="stat-row"><span>RECORD / MORALITY</span><span>${w.wins}W-${w.losses}L • F:${w.faceMeter} / H:${w.heelMeter}</span></div>
              <div class="stat-row">
                <span>LOYALTY</span>
                <span style="color:${loyaltyColor}">${w.loyalty}/100 ${w.loyalty < 45 ? '⚠ BETRAYAL RISK' : ''}</span>
              </div>
              ${
                isLocked
                  ? `<div class="badge-danger" style="line-height:1.35">LOCKED IN COUNTY JAIL! Visit Jail to Pay Bail or trigger a JAILBREAK RIOT!</div>`
                  : ''
              }
              ${
                w.promises && w.promises.length > 0
                  ? `<div class="badge-danger" style="line-height:1.35">${w.promises[0].type.toUpperCase()} PROMISE (${w.promises[0].matchesLeft} LEFT): ${w.promises[0].criteriaText}</div>`
                  : ''
              }
              ${
                w.neckInjury || (w.injuries && w.injuries.length > 0)
                  ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                      <span class="badge-danger">${w.neckInjury ? 'NECK INJURY' : w.injuries[0].toUpperCase()}</span>
                      <button class="btn-retro gold hud-btn-sm" data-cure-neck="${w.id}" ${d.inventory.neck_brace > 0 ? '' : 'disabled'}>CURE (KIT x${d.inventory.neck_brace})</button>
                    </div>`
                  : ''
              }
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
                <button class="btn-retro gold hud-btn-sm" data-inspect-wrestler="${w.id}">INSPECT / CHEMISTRY</button>
                ${
                  idx > 0 && !isLocked
                    ? `<button class="btn-retro hud-btn-sm" data-promote-idx="${idx}">MAKE CAPTAIN</button>`
                    : idx === 0
                    ? `<span style="font-size:14px;color:var(--gold);align-self:center">★ CAPTAIN</span>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('');

      const arsenalCards =
        d.weapons.length > 0
          ? d.weapons
              .map((ow) => {
                const def = WEAPON_CATALOG[ow.weaponId];
                if (!def) return '';
                const isEq = d.equippedWeaponUid === ow.uid;
                return `
                  <div class="jrpg-card ${isEq ? 'active-card' : ''}">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <span class="card-title" style="color:${def.accentHex}">${def.name}</span>
                      <span style="font-size:14px;color:var(--gold)">USES ${ow.durability}/${ow.maxDurability}</span>
                    </div>
                    <div class="stat-row"><span>BRUTALITY: <strong>${def.brutality}/10</strong></span><span>SHOCK: <strong>${def.shockValue}/10</strong></span></div>
                    <button class="btn-retro hud-btn-sm ${isEq ? 'gold' : ''}" data-equip-weapon="${ow.uid}">${isEq ? '★ EQUIPPED' : 'EQUIP'}</button>
                  </div>
                `;
              })
              .join('')
          : `<div class="card-meta">No weapons in your arsenal yet — pick up 1-use weapons off the ground or buy signature Hardcore gear below!</div>`;

      const weaponShopCards = SHOP_WEAPONS.map((w) => {
        const canBuy = d.cash >= w.cost && d.weapons.length < 12;
        return `
          <div class="jrpg-card" style="border-left:4px solid ${w.accentHex}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="card-title" style="color:${w.accentHex}">${w.name}</span>
              <span style="color:var(--gold);font-weight:700">$${w.cost}</span>
            </div>
            <div class="stat-row">
              <span>BRUTALITY: <strong style="color:#ff8a93">${w.brutality}</strong></span>
              <span>SHOCK: <strong style="color:var(--cyan)">${w.shockValue}</strong></span>
              <span>USES: <strong style="color:var(--emerald)">${w.maxDurability}</strong></span>
            </div>
            <div class="card-meta">${w.description}</div>
            <button class="btn-retro ${canBuy ? 'primary' : ''}" data-buy-weapon="${w.id}" ${canBuy ? '' : 'disabled'}>BUY WEAPON ($${w.cost})</button>
          </div>
        `;
      }).join('');

      const shopCards = (Object.keys(ITEMS) as Array<keyof InventoryState>)
        .map((k) => {
          const item = ITEMS[k];
          const owned = d.inventory[k];
          const canBuy = d.cash >= item.cost;
          return `
            <div class="jrpg-card">
              <div style="display:flex;justify-content:space-between">
                <span class="card-title">${item.name}</span>
                <span style="color:var(--emerald)">Owned: ${owned}</span>
              </div>
              <div class="card-meta">${item.description}</div>
              <button class="btn-retro ${canBuy ? 'gold' : ''}" data-buy-item="${k}" ${canBuy ? '' : 'disabled'}>BUY ($${item.cost})</button>
            </div>
          `;
        })
        .join('');

      const rbPct = Math.round((1 - gameState.getRuleBreakerPayoutMultiplier()) * 100);

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">${d.stableName} (${d.rosterIds.length}/${maxRoster}) • $${d.cash}</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            ${this.renderHubTabsHtml('roster')}
            <div class="hub-body">
              <div class="stat-row" style="font-size:15px;color:var(--cyan)">
                <span>SALARY MULT: <strong style="color:var(--gold)">${salaryPct}%</strong></span>
                <span>GOALS DONE: <strong style="color:var(--emerald)">${d.goalsCompleted ?? 0}</strong></span>
              </div>
              ${
                d.ruleBreakerLevel > 0
                  ? `<div class="jrpg-card" style="border-color:var(--crimson)">
                      <div class="card-title" style="color:var(--crimson)">RULE BREAKER: LV ${d.ruleBreakerLevel} (${d.cheatCount} Cheats)</div>
                      <div class="card-meta">Cheats are easier, BUT match cash payouts drop by <strong>-${rbPct}%</strong> and fans boo!</div>
                    </div>`
                  : ''
              }
              <div class="card-grid">${rosterCards}</div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">YOUR WEAPON ARSENAL (${d.weapons.length}/12)</div>
              <div class="card-grid">${arsenalCards}</div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">HARDCORE WEAPONS SHOP</div>
              <div class="card-grid">${weaponShopCards}</div>
              <div class="jrpg-card active-card">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                  <div>
                    <div class="card-title">SECURITY / BODYGUARDS (${d.protectionMatches} matches)</div>
                    <div class="card-meta">Blocks mid-match ambushes & lets you escape roving brawls free.</div>
                  </div>
                  <button id="btn-hire-security" class="btn-retro gold" ${d.cash >= 75 ? '' : 'disabled'}>HIRE ($75 / 3 MATCHES)</button>
                </div>
              </div>
              <div class="modal-title" style="font-size:16px;margin-top:4px">DOJO SUPPLY SHOP</div>
              <div class="card-grid">${shopCards}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'post_fight' && this.modalPayload.postFight) {
      const pf = this.modalPayload.postFight;
      const tpl = WRESTLER_TEMPLATES[pf.wrestlerId] ?? ALL_WRESTLER_LIST[1];
      return talkHtml({
        who: tpl,
        about: 'Knocked out cold',
        mood: 'hurt',
        says: 'Ugh... okay, okay! You got me. Just leave my wallet alone, man...',
        buttons: `
          <button id="btn-postfight-spare" class="btn-retro gold">Let him go<small>+8 face</small></button>
          <button id="btn-postfight-rob" class="btn-retro primary">Rob him, about $${pf.robCash}<small>+15 heel, -8 popularity, ${Math.round(pf.arrestRisk * 100)}% chance of jail</small></button>`,
      });
    }

    if (this.activeModal === 'infighting' && this.modalPayload.infighting) {
      const inf = this.modalPayload.infighting;
      const nameA = WRESTLER_TEMPLATES[inf.fighterAId]?.name ?? 'Wrestler A';
      const nameB = WRESTLER_TEMPLATES[inf.fighterBId]?.name ?? 'Wrestler B';
      const warnTargetId = this.pendingExpelWarningId;
      const warnPromises = warnTargetId ? gameState.getProtectTeammatePromisesForTarget(warnTargetId) : [];
      const warnHtml =
        warnTargetId && warnPromises.length > 0
          ? `<div class="jrpg-card" style="border-color:var(--crimson);background:rgba(127,29,29,0.55);color:#ffd4d8;font-size:15px">
               <strong>WARNING!</strong> Expelling <strong>${WRESTLER_TEMPLATES[warnTargetId]?.name ?? 'this wrestler'}</strong> will IMMEDIATELY BREAK
               <strong>${warnPromises.map((p) => p.requesterName).join(', ')}</strong>'s Protect Teammate promise and trigger a betrayal!
               Click the Expel button again to confirm.
             </div>`
          : '';
      const firstA = nameA.split(' ')[0];
      const firstB = nameB.split(' ')[0];
      return talkHtml({
        who: WRESTLER_TEMPLATES[inf.fighterAId] ?? ALL_WRESTLER_LIST[1],
        and: WRESTLER_TEMPLATES[inf.fighterBId],
        about: `Fighting with ${nameB}`,
        says: `Boss, tell ${firstB} to stay out of my face, or I'll put him through that wall!`,
        note: warnHtml,
        buttons: `
          <button class="btn-retro gold" data-resolve-infight="reconcile">Talk it out, both of you<small>They get along better, more loyal, +10 face</small></button>
          <button class="btn-retro" data-resolve-infight="break_up">Pull them apart<small>A little better, +7 face</small></button>
          <button class="btn-retro" data-resolve-infight="side_a">${firstA} is right<small>${firstB} won't like it</small></button>
          <button class="btn-retro" data-resolve-infight="side_b">${firstB} is right<small>${firstA} won't like it</small></button>
          <button class="btn-retro primary" data-resolve-infight="let_fight">Let them fight<small>Less loyal, +8 heel</small></button>
          <button class="btn-retro primary" data-resolve-infight="expel_a">${warnTargetId === inf.fighterAId ? 'Really kick out' : 'Kick out'} ${firstA}</button>
          <button class="btn-retro primary" data-resolve-infight="expel_b">${warnTargetId === inf.fighterBId ? 'Really kick out' : 'Kick out'} ${firstB}</button>`,
      });
    }

    if (this.activeModal === 'goals') {
      const offer = gameState.ensureGoalOffer();
      const d = gameState.data;
      const moral = gameState.getMoralityInfo();
      const renderGoalCard = (opt: typeof offer.good, isGood: boolean) => {
        const picked = offer.chosenAlignment === opt.alignment;
        const borderCol = isGood ? 'var(--emerald)' : 'var(--crimson)';
        return `
          <div class="jrpg-card ${picked ? 'active-card' : ''}" style="border-color:${borderCol}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="card-title" style="color:${isGood ? 'var(--emerald)' : '#ff8a93'}">${isGood ? '★ FACE GOAL' : '☠ HEEL GOAL'}</span>
              <span style="font-size:14px;color:var(--gold)">${opt.progress}/${opt.target}</span>
            </div>
            <div style="font-weight:700;font-size:16px;color:#fff">${opt.title}</div>
            <div class="card-meta">${opt.description}</div>
            <div style="font-size:14px;color:var(--cyan)">REWARD: <strong style="color:var(--gold)">${opt.rewardLabel}</strong></div>
            <div style="font-size:14px;color:${isGood ? '#a7f3d0' : '#ffb8c0'}">${isGood ? `+${opt.faceDelta} FACE METER` : `+${opt.heelDelta} HEEL METER`}</div>
            <button class="btn-retro ${picked ? 'gold' : isGood ? '' : 'primary'}" data-choose-goal="${opt.alignment}">
              ${picked ? '✓ ACTIVE FOCUS' : `FOCUS THIS GOAL`}
            </button>
          </div>
        `;
      };

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">DUAL-CHOICE CAREER GOALS</h2>
              <div style="display:flex;gap:6px">
                <button id="btn-reroll-goals" class="btn-retro hud-btn-sm">NEW PAIR</button>
                <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
              </div>
            </div>
            ${this.renderHubTabsHtml('goals')}
            <div class="hub-body">
              <div class="jrpg-card" style="padding:10px 12px">
                <div class="stat-row">
                  <span>FACE: <strong style="color:#2ed573">${moral.face}/100</strong></span>
                  <span>HEEL: <strong style="color:#ff4757">${moral.heel}/100</strong></span>
                  <span>STYLE: <strong style="color:${moral.color}">${moral.label}</strong></span>
                </div>
                <div class="stat-row" style="margin-top:4px;color:var(--muted)">
                  <span>MAX CREW: <strong style="color:var(--gold)">${d.maxRosterSize || 4}</strong></span>
                  <span>SALARY: <strong style="color:var(--gold)">${Math.round((d.salaryMultiplier || 1) * 100)}%</strong></span>
                  <span>DONE: <strong style="color:var(--emerald)">${d.goalsCompleted || 0}</strong></span>
                </div>
              </div>
              <div class="card-grid">
                ${renderGoalCard(offer.good, true)}
                ${renderGoalCard(offer.bad, false)}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'encounter' && this.modalPayload.altercation) {
      const alt = this.modalPayload.altercation;
      const tpl = WRESTLER_TEMPLATES[alt.wrestlerId] ?? ALL_WRESTLER_LIST[1];
      const st = alt.stableId ? gameState.data.rivalStables.find((s) => s.id === alt.stableId) : null;
      const rank = st ? gameState.getRankings().find((r) => r.id === st.id)?.rank ?? 1 : 0;
      const affil = st ? `#${rank} ${st.name}` : 'Free Agent';
      const hasSec = gameState.data.protectionMatches > 0;
      const maxRoster = gameState.data.maxRosterSize || 4;
      const rosterFull = gameState.data.rosterIds.length >= maxRoster;

      const cash = gameState.data.cash;
      const first = tpl.name.split(' ')[0];
      const bye = (label: string) => `<button id="btn-enc-walk" class="btn-retro">${label}</button>`;
      const fightInstead = `<button id="btn-enc-fight" class="btn-retro primary">Fight him instead</button>`;
      let says = "You're in my way. Let's settle this in the ring!";
      let note = '';
      let buttons = `
        <button id="btn-enc-fight" class="btn-retro primary">Fight ${first} in the ring</button>
        ${bye(hasSec ? 'Have security walk me out' : 'Walk away')}`;

      if (alt.kind === 'fan_challenge') {
        says = "Pro wrestling is FAKE! Prove you're tough, right here, right now!";
        note = 'Win: +10 popularity and cash. Lose: -12 popularity.';
        buttons = `<button id="btn-enc-area-fight" class="btn-retro primary">Show him how fake it is</button>${bye('Walk away')}`;
      } else if (alt.kind === 'jail_inmate') {
        const bail = alt.bailCost ?? 75;
        const mine = alt.isLockedStablemate;
        const canBail = cash >= bail && (mine || !rosterFull);
        says = mine
          ? `Boss, get me out of here! Bail is $${bail}, or we could just bust out...`
          : `Hey, champ! Get me out and I'll join your stable. Bail is $${bail}, or we could just bust out...`;
        note = 'Lose a breakout and the cops want you even more.';
        const bailLabel = !mine && rosterFull ? `Stable full (${maxRoster} of ${maxRoster})` : cash >= bail ? `Pay his bail, $${bail}` : `Bail is $${bail}, you have $${cash}`;
        buttons = `
          <button id="${mine ? 'btn-enc-bail-ally' : 'btn-enc-bail-recruit'}" class="btn-retro gold" ${canBail ? '' : 'disabled'}>${bailLabel}</button>
          <button id="btn-enc-jailbreak-riot" class="btn-retro primary">Break him out<small>Fight the guards, costs nothing</small></button>
          ${bye('Leave him there')}`;
      } else if (alt.kind === 'area_challenge' && alt.areaMatchType) {
        const lines: Record<NonNullable<RovingAltercation['areaMatchType']>, string> = {
          street_fight: 'You and me, right here on the street. No rules!',
          cellblock_brawl: 'This is my yard. You want to walk through it? Fight me for it!',
          vault_heist: "Last man standing on this marble gets the vault money. That's $260!",
          supermarket_brawl: 'Get out of my aisle, or this shopping cart is going through you!',
        };
        says = lines[alt.areaMatchType];
        buttons = `<button id="btn-enc-area-fight" class="btn-retro primary">Fight him here</button>${bye('Walk away')}`;
      } else if (alt.kind === 'offer_money' && !rosterFull) {
        const cost = alt.cashDemand ?? tpl.recruitCost;
        const canPay = cash >= cost;
        says = `Pay me $${cost} up front and I'll join ${gameState.data.stableName} right now.`;
        buttons = `<button id="btn-enc-accept-money" class="btn-retro gold" ${canPay ? '' : 'disabled'}>${canPay ? `Pay him $${cost}` : `He wants $${cost}, you have $${cash}`}</button>${fightInstead}${bye('No thanks')}`;
      } else if (alt.kind === 'offer_fight' && !rosterFull) {
        says = "I only ride with real fighters. Beat me one on one and I'll join you for free!";
        buttons = `<button id="btn-enc-impress-fight" class="btn-retro primary">You're on</button>${bye('No thanks')}`;
      } else if (alt.kind === 'offer_item' && alt.itemDemand && !rosterFull) {
        const item = ITEMS[alt.itemDemand];
        const owned = gameState.data.inventory[alt.itemDemand];
        says = `I'm banged up from the road. Give me a ${item.name} and I'm on your side.`;
        buttons = `<button id="btn-enc-accept-item" class="btn-retro gold" ${owned > 0 ? '' : 'disabled'}>${owned > 0 ? `Give him one<small>You have ${owned}</small>` : `You don't have a ${item.name}`}</button>${fightInstead}${bye('No thanks')}`;
      } else if (alt.kind === 'offer_revenge' && !rosterFull) {
        says = `${alt.revengeTargetWrestlerName} cost me everything! Swear you'll beat him and I'll join you today.`;
        note = `Beat ${alt.revengeTargetWrestlerName} of ${alt.revengeTargetStableName} within 3 matches, or ${first} betrays you.`;
        buttons = `<button id="btn-enc-accept-revenge" class="btn-retro gold">I swear it<small>He joins your stable</small></button>${fightInstead}${bye('No thanks')}`;
      } else if (alt.kind === 'offer_promise' && alt.promiseOffer && !rosterFull) {
        const po = alt.promiseOffer;
        says = `${po.reason}! Give me your word and I'm loyal for life.`;
        note = `${po.criteriaText} You have ${po.matchesLeft} matches. ${po.failureConsequence}`;
        buttons = `<button id="btn-enc-accept-promise" class="btn-retro gold">You have my word<small>He joins your stable</small></button>${fightInstead}${bye('No thanks')}`;
      }
      return talkHtml({ who: tpl, about: `${tpl.archetype} • ${affil}`, says, note, buttons });
    }

    if (this.activeModal === 'double_cross' && gameState.data.pendingDoubleCrossId) {
      const tpl = WRESTLER_TEMPLATES[gameState.data.pendingDoubleCrossId] ?? ALL_WRESTLER_LIST[1];
      const reason = gameState.data.pendingBetrayalReason ?? 'Low loyalty boiled over!';
      return talkHtml({
        who: tpl,
        about: `Just walked out on ${gameState.data.stableName}`,
        says: "I'm done taking orders from you! You and me, in the ring, right now!",
        note: `${reason} If you lose, ${tpl.name} takes some of your wrestlers with him.`,
        buttons: `<button id="btn-accept-double-cross" class="btn-retro primary">Grudge match. Let's go</button>`,
      });
    }

    return '';
  }

  // --- Distinct Training Modals (Heavy Bag L/R + O2 | Squat Rack Rhythm Highway) ---

  private renderTrainingModalHtml(): string {
    const station = this.modalPayload.station ?? 'heavy_bag';
    const w = gameState.getWrestler(this.trainWrestlerId) ?? gameState.getLeadWrestler();
    const rosterOpts = gameState
      .getActiveRoster()
      .map((m) => {
        const tpl = WRESTLER_TEMPLATES[m.id] ?? ALL_WRESTLER_LIST[0];
        const sel = this.trainWrestlerId === m.id ? 'selected' : '';
        return `<button class="btn-retro hud-btn-sm ${sel}" data-train-pick="${m.id}" ${this.bagActive || this.squatActive ? 'disabled' : ''}>${tpl.name.split(' ')[0]} (LV ${m.level})${m.neckInjury ? ' ⚠' : ''}</button>`;
      })
      .join('');

    if (station === 'heavy_bag') {
      const spot = gameState.getSpotterBonus(w.id, 'heavy_bag');
      const targetPunches = 12 + w.level * 4;
      const spotterLine =
        spot.spotters.length > 0
          ? spot.spotters.map((s) => `${s.name.split(' ')[0]} (+${s.score})`).join(', ')
          : 'None yet — recruit stablemates to spot you!';

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">HEAVY BAG — ALTERNATING L/R PUNCH + O2</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            <div class="card-meta">
              Alternate <strong>A / ← (LEFT)</strong> and <strong>D / → (RIGHT)</strong> to hit <strong>${targetPunches} punches</strong> before time runs out! Pause briefly to recover <strong>O2</strong> — if O2 hits 0%, you gas out!
            </div>
            ${renderSpotterSelectorHtml(w.id, 'heavy_bag')}
            <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>

            ${
              this.bagActive
                ? `
              <div class="bag-arena">
                <div style="display:flex;justify-content:space-between;width:100%;font-size:15px">
                  <span style="color:var(--gold)">PUNCHES: <strong id="bag-count">${this.bagPunches} / ${this.bagTarget}</strong></span>
                  <span style="color:var(--cyan)">TIME: <strong id="bag-time">${this.bagTimeLeft.toFixed(1)}s</strong></span>
                </div>
                <div style="width:100%">
                  <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:2px">
                    <span>O2 METER (Pause briefly to breathe!)</span>
                    <span id="bag-o2-label">${Math.round(this.bagO2)}%</span>
                  </div>
                  <div class="bar-track" style="width:100%;height:14px">
                    <div id="bag-o2-bar" class="bar-fill o2-bar-fill" style="width:${this.bagO2}%"></div>
                  </div>
                </div>
                <img id="bag-img" src="assets/sprites/prop_heavy_bag.png" class="bag-visual" alt="Heavy Bag" />
                <div id="bag-feedback" style="font-size:14px;color:var(--gold)">${this.bagFeedback}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%">
                  <button id="btn-punch-left" class="btn-retro primary bag-punch-btn">← LEFT JAB</button>
                  <button id="btn-punch-right" class="btn-retro primary bag-punch-btn">RIGHT CROSS →</button>
                </div>
              </div>
            `
                : `<button id="btn-bag-start" class="btn-retro primary">START HEAVY BAG SET (TARGET: ${targetPunches})</button>`
            }

            ${
              this.trainResultText
                ? `<div class="jrpg-card active-card" style="color:${this.trainResultBad ? 'var(--crimson)' : 'var(--emerald)'};text-align:center;font-weight:700">${this.trainResultText}</div>`
                : ''
            }
          </div>
        </div>
      `;
    }

    if (station === 'squat_rack') {
      const spot = gameState.getSpotterBonus(w.id, 'squat_rack');
      const spotterLine =
        spot.spotters.length > 0
          ? spot.spotters.map((s) => `${s.name.split(' ')[0]} (+${s.score})`).join(', ')
          : 'None yet — recruit stablemates to spot you!';

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel">
            <div class="modal-header">
              <h2 class="modal-title">SQUAT RACK — RHYTHM REP LIFTING</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            <div class="card-meta">
              Time each phase of every squat rep as notes cross the GOLD hit line! Miss 4+ notes and you <strong>DROP THE BAR ON YOUR NECK</strong> (carries injury penalty into matches until cleared with a Physio Kit!).
            </div>
            ${renderSpotterSelectorHtml(w.id, 'squat_rack')}
            <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>

            ${
              this.squatActive
                ? `
              <div style="display:flex;flex-direction:column;gap:8px;align-items:center">
                <div style="display:flex;justify-content:space-between;width:100%;max-width:380px;font-size:14px">
                  <span style="color:var(--emerald)">HITS: <strong id="sq-hits">${this.squatHits}</strong></span>
                  <span style="color:var(--gold)">PERFECT: <strong id="sq-perf">${this.squatPerfects}</strong></span>
                  <span style="color:var(--crimson)">MISSES: <strong id="sq-miss">${this.squatMisses} / 4</strong></span>
                </div>
                <div class="rhythm-highway" id="rhythm-highway">
                  <div class="rhythm-lane" id="rhythm-lane-0"></div>
                  <div class="rhythm-lane" id="rhythm-lane-1"></div>
                  <div class="rhythm-lane" id="rhythm-lane-2"></div>
                  <div class="rhythm-hit-line"></div>
                </div>
                <div id="sq-feedback" style="font-size:14px;color:var(--gold)">${this.squatFeedback}</div>
                <div class="rhythm-pads">
                  <button class="btn-retro rhythm-pad-btn" data-squat-lane="0" style="border-color:#ff7675"><span>A / ←</span><small>DESCEND</small></button>
                  <button class="btn-retro rhythm-pad-btn" data-squat-lane="1" style="border-color:#ffd447"><span>S / ↓</span><small>DRIVE</small></button>
                  <button class="btn-retro rhythm-pad-btn" data-squat-lane="2" style="border-color:#74b9ff"><span>D / →</span><small>LOCKOUT</small></button>
                </div>
              </div>
            `
                : `<button id="btn-squat-start" class="btn-retro primary">UNRACK BARBELL (START RHYTHM SET)</button>`
            }

            ${
              this.trainResultText
                ? `<div class="jrpg-card active-card" style="color:${this.trainResultBad ? 'var(--crimson)' : 'var(--emerald)'};text-align:center;font-weight:700">${this.trainResultText}</div>`
                : ''
            }
          </div>
        </div>
      `;
    }

    // Ring Drills conditioning
    return `
      <div class="modal-backdrop">
        <div class="jrpg-box modal-panel">
          <div class="modal-header">
            <h2 class="modal-title">RING DRILLS — CONDITIONING</h2>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
          <div class="card-meta">Run ropes and bump drills to boost MAX STAMINA (+6) & MAX HP (+10) plus $16 sparring pay!</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>
          <button id="btn-ring-drill-go" class="btn-retro primary">RUN CONDITIONING DRILL</button>
          ${
            this.trainResultText
              ? `<div class="jrpg-card active-card" style="color:var(--emerald);text-align:center;font-weight:700">${this.trainResultText}</div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  private bindModalEvents(): void {
    document.getElementById('btn-close-modal')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      this.closeModal();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.hubTab as
          | 'roster'
          | 'goals'
          | 'rankings'
          | 'managers'
          | 'closet'
          | 'styles';
        if (!tab || tab === this.activeModal) return;
        sound.playSfx('sfx_menu_move');
        if (tab === 'goals') gameState.ensureGoalOffer();
        this.openModal(tab);
      });
    });

    document.getElementById('btn-ring-drills')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.openModal('train', { station: 'ring_drills' });
    });

    document.getElementById('btn-start-hardcore')?.addEventListener('click', () => {
      if (gameState.data.cash < 120) return;
      gameState.data.cash = Math.max(0, gameState.data.cash - 120);
      void gameState.saveNow();
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createHardcoreMatch());
    });

    document.getElementById('btn-start-gauntlet')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createGauntlet());
    });

    document.getElementById('btn-start-steel-cage')?.addEventListener('click', () => {
      if (gameState.data.cash < 150) return;
      gameState.data.cash = Math.max(0, gameState.data.cash - 150);
      void gameState.saveNow();
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createSteelCageMatch());
    });

    document.getElementById('btn-start-elimination')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createEliminationMatch());
    });

    document.getElementById('btn-start-handicap-1v2')?.addEventListener('click', () => {
      if (gameState.data.cash < 125) return;
      gameState.data.cash = Math.max(0, gameState.data.cash - 125);
      void gameState.saveNow();
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createHandicapMatch('handicap_1v2'));
    });

    document.getElementById('btn-start-handicap-2v3')?.addEventListener('click', () => {
      if (gameState.data.cash < 180 || gameState.data.rosterIds.length < 2) return;
      gameState.data.cash = Math.max(0, gameState.data.cash - 180);
      void gameState.saveNow();
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createHandicapMatch('handicap_2v3'));
    });

    document.getElementById('btn-jump-managers')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.openModal('managers');
    });

    document.getElementById('btn-jump-managers-inline')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.openModal('managers');
    });

    document.querySelectorAll<HTMLButtonElement>('[data-inspect-stable]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.inspectedStableId = btn.dataset.inspectStable ?? null;
        sound.playSfx('sfx_menu_move');
        this.renderOverworldHUD();
      });
    });

    document.getElementById('btn-clear-warrant')?.addEventListener('click', () => {
      const res = gameState.clearWantedWarrant();
      if (res.ok) {
        sound.playSfx('sfx_timing_perfect');
        this.renderOverworldHUD();
      }
    });

    document.querySelectorAll<HTMLButtonElement>('[data-bail-ally]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const allyId = btn.dataset.bailAlly!;
        if (gameState.bailOutStablemate(allyId).ok) {
          sound.playSfx('sfx_victory');
          this.getDojoScene()?.rebuildDojoScouts();
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-riot-ally]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const allyId = btn.dataset.riotAlly!;
        sound.playSfx('sfx_bell');
        this.startCustomMatch(gameState.createJailbreakRiot(allyId, true));
      });
    });

    document.getElementById('btn-pay-own-bail')?.addEventListener('click', () => {
      gameState.payOwnBail();
      sound.playSfx('sfx_timing_perfect');
      this.getDojoScene()?.releaseFromCell();
      this.closeModal();
    });

    document.getElementById('btn-enter-cell')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.closeModal();
    });

    document.getElementById('btn-attempt-breakout')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.openModal('cop_confrontation');
    });

    document.getElementById('btn-cop-bribe')?.addEventListener('click', () => {
      const res = gameState.bribeCopsForRelease();
      if (res.ok) {
        sound.playSfx('sfx_timing_perfect');
        this.getDojoScene()?.releaseFromCell();
        this.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
      }
    });

    document.getElementById('btn-cop-match')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createCopWrestlerMatch());
    });

    document.getElementById('btn-cop-prison-hit')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startCustomMatch(gameState.createPrisonHitMatch());
    });

    document.getElementById('btn-cellmate-befriend')?.addEventListener('click', () => {
      gameState.interactWithCellmate('befriend');
      sound.playSfx('sfx_menu_confirm');
      this.renderOverworldHUD();
    });

    document.getElementById('btn-cellmate-antagonize')?.addEventListener('click', () => {
      gameState.interactWithCellmate('antagonize');
      sound.playSfx('sfx_slam');
      this.renderOverworldHUD();
    });

    document.getElementById('btn-cellmate-fight')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      const cmId = gameState.data.jailSentence?.cellmateId;
      this.startCustomMatch(gameState.createPrisonHitMatch(cmId));
    });

    document.getElementById('btn-jailbreak-brawl')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      const lockedAlly = gameState.data.jailedRosterIds[0];
      this.startCustomMatch(
        gameState.createJailbreakRiot(lockedAlly, Boolean(lockedAlly))
      );
    });

    document.getElementById('btn-cellblock-exhibition')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      const opp = ALL_WRESTLER_LIST[18]?.id ?? 'w_19';
      this.startCustomMatch(gameState.createAreaMatch('cellblock_brawl', opp));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-bribe-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.bribeTier as TitleTier;
        const res = gameState.bribePromoterForTitleShot(tier);
        if (res.ok) {
          sound.playSfx('sfx_victory');
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-title-match]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.titleMatch as TitleTier;
        sound.playSfx('sfx_bell');
        this.startCustomMatch(gameState.createTitleMatch(tier));
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-fight-stable]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stId = btn.dataset.fightStable!;
        sound.playSfx('sfx_menu_confirm');
        this.startCustomMatch(gameState.createRandomMatchForStable(stId));
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-train-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.trainWrestlerId = btn.dataset.trainPick!;
        sound.playSfx('sfx_menu_move');
        this.renderOverworldHUD();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-select-spotter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.selectSpotter || null;
        gameState.setSelectedSpotter(sid);
        sound.playSfx('sfx_menu_move');
        this.renderOverworldHUD();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-inspect-wrestler]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.inspectWrestler!;
        sound.playSfx('sfx_menu_confirm');
        this.openModal('inspector', { inspectWrestlerId: wid });
      });
    });

    document.getElementById('btn-inspector-back')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      this.openModal('roster');
    });

    // Heavy Bag start & punch buttons (pointerdown for zero-latency mobile tapping)
    document.getElementById('btn-bag-start')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startHeavyBagMinigame();
    });
    document.getElementById('btn-punch-left')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handleBagPunch('left');
    });
    document.getElementById('btn-punch-right')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handleBagPunch('right');
    });

    // Squat Rack start & lane pads (pointerdown for zero-latency mobile rhythm timing)
    document.getElementById('btn-squat-start')?.addEventListener('click', () => {
      sound.playSfx('sfx_bell');
      this.startSquatRackMinigame();
    });
    document.querySelectorAll<HTMLButtonElement>('[data-squat-lane]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const lane = Number(btn.dataset.squatLane) as 0 | 1 | 2;
        this.handleSquatLaneHit(lane);
      });
    });

    // Ring Drill
    document.getElementById('btn-ring-drill-go')?.addEventListener('click', () => {
      const res = gameState.applyRingDrillsResult(this.trainWrestlerId);
      const tpl = WRESTLER_TEMPLATES[this.trainWrestlerId];
      sound.playSfx('sfx_train');
      this.getDojoScene()?.celebrateEffect();
      this.trainResultText = `${tpl?.name}: ${res.statText} (+$${res.cashEarned})`;
      this.trainResultBad = false;
      this.renderOverworldHUD();
    });

    // Recruit
    document.getElementById('btn-recruit-npc')?.addEventListener('click', () => {
      const npcId = this.modalPayload.npcId!;
      if (gameState.recruitWrestler(npcId)) {
        sound.playSfx('sfx_victory');
        this.getDojoScene()?.rebuildDojoScouts();
        this.getDojoScene()?.celebrateEffect();
        this.closeModal();
      }
    });

    // Roster & Shop
    document.querySelectorAll<HTMLButtonElement>('[data-promote-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.promoteIdx);
        gameState.swapRosterOrder(0, idx);
        this.getDojoScene()?.refreshPlayerSprite();
        sound.playSfx('sfx_menu_confirm');
        this.renderOverworldHUD();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-cure-neck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.cureNeck!;
        if (gameState.clearNeckInjury(id)) {
          sound.playSfx('sfx_timing_perfect');
          this.renderOverworldHUD();
        }
      });
    });

    document.getElementById('btn-hire-security')?.addEventListener('click', () => {
      if (gameState.hireProtection().ok) {
        sound.playSfx('sfx_timing_perfect');
        this.renderOverworldHUD();
      }
    });

    document.querySelectorAll<HTMLButtonElement>('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.buyItem as keyof InventoryState;
        if (gameState.buyItem(k)) {
          sound.playSfx('sfx_train');
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-buy-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.buyWeapon!;
        if (gameState.buyWeapon(wid).ok) {
          sound.playSfx('sfx_train');
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-equip-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.equipWeapon!;
        gameState.equipWeapon(uid);
        sound.playSfx('sfx_menu_confirm');
        this.renderOverworldHUD();
      });
    });

    // Closet: Team Colors, Outfits & Popularity Upgrades
    document.querySelectorAll<HTMLButtonElement>('[data-pick-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.pickColor!;
        if (gameState.selectOrBuyTeamColor(cid).ok) {
          sound.playSfx('sfx_timing_perfect');
          this.getDojoScene()?.refreshPlayerSprite();
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-outfit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const oid = btn.dataset.pickOutfit!;
        if (gameState.selectOrBuyTeamOutfit(oid).ok) {
          sound.playSfx('sfx_victory');
          this.getDojoScene()?.celebrateEffect();
          this.renderOverworldHUD();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-buy-closet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.buyCloset!;
        if (gameState.buyClosetUpgrade(uid).ok) {
          sound.playSfx('sfx_victory');
          this.getDojoScene()?.celebrateEffect();
          this.renderOverworldHUD();
        }
      });
    });

    // Managers (Hire / Activate / Fire)
    document.querySelectorAll<HTMLButtonElement>('[data-set-manager]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.setManager!;
        const res = gameState.hireOrActivateManager(mid === 'none' ? null : mid);
        if (res.ok) {
          sound.playSfx('sfx_menu_confirm');
          this.renderOverworldHUD();
        }
      });
    });

    // Post-Overworld-Fight Rob / Spare
    document.getElementById('btn-postfight-rob')?.addEventListener('click', () => {
      const pf = this.modalPayload.postFight;
      const room = pf?.roomId ?? this.getDojoScene()?.getCurrentRoom() ?? 'streets';
      const res = gameState.attemptRobNpc(room);
      if (res.arrested) {
        sound.playSfx('sfx_timing_miss');
        sound.playSfx('sfx_bell');
        this.getDojoScene()?.switchRoom('jail');
        this.openModal('arrested');
      } else {
        sound.playSfx('sfx_train');
        this.getDojoScene()?.celebrateEffect();
        this.closeModal();
      }
    });

    document.getElementById('btn-postfight-spare')?.addEventListener('click', () => {
      gameState.adjustMorality(8, 'Spared defeated opponent!');
      gameState.recordGoalProgress('spare_rival', 1);
      sound.playSfx('sfx_menu_confirm');
      this.closeModal();
    });

    // Stable Infighting Resolution
    document.querySelectorAll<HTMLButtonElement>('[data-resolve-infight]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inf = this.modalPayload.infighting;
        const choice = btn.dataset.resolveInfight as
          | 'break_up'
          | 'reconcile'
          | 'side_a'
          | 'side_b'
          | 'let_fight'
          | 'expel_a'
          | 'expel_b';
        if (inf) {
          if (choice === 'expel_a' || choice === 'expel_b') {
            const targetId = choice === 'expel_a' ? inf.fighterAId : inf.fighterBId;
            const protectedBy = gameState.getProtectTeammatePromisesForTarget(targetId);
            if (protectedBy.length > 0 && this.pendingExpelWarningId !== targetId) {
              this.pendingExpelWarningId = targetId;
              sound.playSfx('sfx_timing_miss');
              this.renderOverworldHUD();
              return;
            }
          }
          gameState.resolveInfighting(inf.fighterAId, inf.fighterBId, choice);
          const dojo = this.getDojoScene();
          dojo?.clearInfighting();
          if (choice === 'expel_a' || choice === 'expel_b') {
            dojo?.rebuildDojoScouts();
          }
          sound.playSfx(choice === 'break_up' || choice === 'reconcile' ? 'sfx_timing_perfect' : 'sfx_slam');
          this.closeModal();
        }
      });
    });

    // Dual-Choice Goals
    document.querySelectorAll<HTMLButtonElement>('[data-choose-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const align = btn.dataset.chooseGoal as 'good' | 'bad';
        gameState.chooseGoal(align);
        sound.playSfx('sfx_menu_confirm');
        this.renderOverworldHUD();
      });
    });

    document.getElementById('btn-reroll-goals')?.addEventListener('click', () => {
      gameState.ensureGoalOffer(true);
      sound.playSfx('sfx_menu_move');
      this.renderOverworldHUD();
    });

    // Roving Wrestler Altercations (Fight, Area Matches, Jail Bail-Out, or Offer to Join)
    document.getElementById('btn-enc-area-fight')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt && alt.areaMatchType) {
        sound.playSfx('sfx_bell');
        this.startCustomMatch(
          gameState.createAreaMatch(alt.areaMatchType, alt.wrestlerId, {
            isFanChallenge: alt.kind === 'fan_challenge',
            stableId: alt.stableId,
          })
        );
      }
    });
    document.getElementById('btn-enc-bail-ally')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt && gameState.bailOutStablemate(alt.wrestlerId).ok) {
        sound.playSfx('sfx_victory');
        this.getDojoScene()?.rebuildDojoScouts();
        this.getDojoScene()?.celebrateEffect();
        this.closeModal();
      }
    });
    document.getElementById('btn-enc-jailbreak-riot')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        sound.playSfx('sfx_bell');
        this.startCustomMatch(
          gameState.createJailbreakRiot(alt.wrestlerId, Boolean(alt.isLockedStablemate))
        );
      }
    });
    document.getElementById('btn-enc-bail-recruit')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        const res = gameState.bailOutWrestler(alt.wrestlerId, alt.bailCost ?? 75);
        if (res.ok) {
          sound.playSfx('sfx_victory');
          this.getDojoScene()?.rebuildDojoScouts();
          this.getDojoScene()?.celebrateEffect();
          this.closeModal();
        } else {
          sound.playSfx('sfx_timing_miss');
          this.closeModal();
        }
      }
    });
    document.getElementById('btn-enc-fight')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        sound.playSfx('sfx_bell');
        this.startCustomMatch(gameState.createMatchAgainstWrestler(alt.wrestlerId, alt.stableId));
      }
    });
    document.getElementById('btn-enc-impress-fight')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        sound.playSfx('sfx_bell');
        this.startCustomMatch(
          gameState.createMatchAgainstWrestler(alt.wrestlerId, alt.stableId, { recruitOnWin: true })
        );
      }
    });
    document.getElementById('btn-enc-accept-money')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
        const cost = alt.cashDemand ?? tpl?.recruitCost ?? 75;
        if (gameState.recruitWrestlerWithCondition(alt.wrestlerId, { costCash: cost, initialLoyalty: 62 })) {
          sound.playSfx('sfx_victory');
          gameState.pushNews(`SIGNED! ${tpl?.name ?? 'Wrestler'} joined ${gameState.data.stableName} for $${cost}!`);
          this.getDojoScene()?.rebuildDojoScouts();
          this.getDojoScene()?.celebrateEffect();
          this.closeModal();
        } else {
          sound.playSfx('sfx_timing_miss');
          this.closeModal();
        }
      }
    });
    document.getElementById('btn-enc-accept-item')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt && alt.itemDemand) {
        const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
        const item = ITEMS[alt.itemDemand];
        const owned = Math.floor(Number(gameState.data.inventory[alt.itemDemand] ?? 0));
        if (owned < 1) {
          sound.playSfx('sfx_timing_miss');
          gameState.pushNews(`CANNOT RECRUIT! You don't own any ${item.name} in your inventory!`);
          this.renderOverworldHUD();
          return;
        }
        if (
          gameState.recruitWrestlerWithCondition(alt.wrestlerId, {
            consumeItem: alt.itemDemand,
            initialLoyalty: 68,
          })
        ) {
          sound.playSfx('sfx_victory');
          gameState.pushNews(
            `SIGNED! ${tpl?.name ?? 'Wrestler'} accepted your ${item.name} and joined ${gameState.data.stableName}!`
          );
          this.getDojoScene()?.rebuildDojoScouts();
          this.getDojoScene()?.celebrateEffect();
          this.closeModal();
        } else {
          sound.playSfx('sfx_timing_miss');
          this.closeModal();
        }
      }
    });
    document.getElementById('btn-enc-accept-revenge')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt) {
        const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
        const ok = gameState.recruitWrestlerWithCondition(alt.wrestlerId, {
          initialLoyalty: 60,
          revengePact: {
            targetStableId: alt.revengeTargetStableId ?? 'rival_stable_1',
            targetStableName: alt.revengeTargetStableName ?? 'Rival Stable',
            targetWrestlerId: alt.revengeTargetWrestlerId ?? 'w_05',
            targetWrestlerName: alt.revengeTargetWrestlerName ?? 'Rival',
            matchesLeft: 3,
          },
        });
        if (ok) {
          sound.playSfx('sfx_victory');
          gameState.pushNews(
            `REVENGE PACT! ${tpl?.name ?? 'Wrestler'} joined — beat ${alt.revengeTargetWrestlerName ?? alt.revengeTargetStableName} within 3 matches!`
          );
          this.getDojoScene()?.rebuildDojoScouts();
          this.getDojoScene()?.celebrateEffect();
          this.closeModal();
        } else {
          sound.playSfx('sfx_timing_miss');
          this.closeModal();
        }
      }
    });
    document.getElementById('btn-enc-accept-promise')?.addEventListener('click', () => {
      const alt = this.modalPayload.altercation;
      if (alt && alt.promiseOffer) {
        const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
        const po = alt.promiseOffer;
        const ok = gameState.recruitWrestlerWithCondition(alt.wrestlerId, {
          initialLoyalty: 62,
          promise: {
            ...po,
            id: `promise_${po.type}_${alt.wrestlerId}_${Date.now()}`,
            requesterId: alt.wrestlerId,
          },
        });
        if (ok) {
          sound.playSfx('sfx_victory');
          gameState.pushNews(
            `PROMISE MADE! ${tpl?.name ?? 'Wrestler'} joined ${gameState.data.stableName} — ${po.criteriaText}`
          );
          this.getDojoScene()?.rebuildDojoScouts();
          this.getDojoScene()?.celebrateEffect();
          this.closeModal();
        } else {
          sound.playSfx('sfx_timing_miss');
          this.closeModal();
        }
      }
    });
    document.getElementById('btn-enc-walk')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      this.closeModal();
    });
    document.getElementById('btn-enc-dodge')?.addEventListener('click', () => {
      if (gameState.data.protectionMatches > 0) {
        sound.playSfx('sfx_menu_confirm');
      } else {
        gameState.data.cash = Math.max(0, gameState.data.cash - 25);
        sound.playSfx('sfx_timing_miss');
      }
      this.closeModal();
    });

    // Double-Cross Challenge
    document.getElementById('btn-accept-double-cross')?.addEventListener('click', () => {
      const tcId = gameState.data.pendingDoubleCrossId;
      if (tcId) {
        sound.playSfx('sfx_bell');
        const dcMatch = gameState.createDoubleCrossMatch(tcId);
        if (!dcMatch && gameState.canTriggerPendingDoubleCross()) {
          // Unexpected booking failure even while both are free: clear pending to prevent infinite reopen loop
          gameState.data.pendingDoubleCrossId = null;
          gameState.data.pendingBetrayalReason = null;
        }
        this.startCustomMatch(dcMatch);
      } else {
        this.closeModal();
      }
    });
  }

  // --- Heavy Bag Logic (Alternating L/R + O2 + Scaling Target) ---

  private startHeavyBagMinigame(): void {
    const w = gameState.getWrestler(this.trainWrestlerId) ?? gameState.getLeadWrestler();
    const spot = gameState.getSpotterBonus(w.id, 'heavy_bag');
    this.bagActive = true;
    this.bagPunches = 0;
    this.bagTarget = 12 + w.level * 4;
    this.bagMaxTime = 12 + spot.extraTimeSec;
    this.bagTimeLeft = this.bagMaxTime;
    this.bagO2 = 100;
    this.bagO2Drain = 8.2 * spot.o2DrainMult;
    this.bagLastHand = null;
    this.bagFeedback = 'ALTERNATE LEFT (A/←) & RIGHT (D/→)!';
    this.trainResultText = '';
    this.renderOverworldHUD();

    let last = performance.now();
    const tick = (now: number) => {
      if (!this.bagActive) return;
      const dt = Math.min(now - last, 50) / 1000;
      last = now;

      this.bagTimeLeft = Math.max(0, this.bagTimeLeft - dt);
      // Recover O2 steadily while breathing between bursts
      this.bagO2 = Math.min(100, this.bagO2 + 24 * dt);

      const timeEl = document.getElementById('bag-time');
      if (timeEl) timeEl.textContent = `${this.bagTimeLeft.toFixed(1)}s`;
      const o2Bar = document.getElementById('bag-o2-bar');
      const o2Lbl = document.getElementById('bag-o2-label');
      if (o2Bar) {
        o2Bar.style.width = `${Math.round(this.bagO2)}%`;
        o2Bar.classList.toggle('danger', this.bagO2 < 28);
      }
      if (o2Lbl) o2Lbl.textContent = `${Math.round(this.bagO2)}%`;

      if (this.bagTimeLeft <= 0) {
        this.finishHeavyBagMinigame(false);
        return;
      }
      this.bagRaf = requestAnimationFrame(tick);
    };
    this.bagRaf = requestAnimationFrame(tick);
  }

  private handleBagPunch(hand: 'left' | 'right'): void {
    if (!this.bagActive) return;
    if (this.bagLastHand === hand) {
      sound.playSfx('sfx_timing_miss', { volume: 0.5 });
      const fb = document.getElementById('bag-feedback');
      if (fb) fb.textContent = 'ALTERNATE HANDS! Switch Left / Right!';
      return;
    }

    this.bagLastHand = hand;
    this.bagPunches += 1;
    this.bagO2 = Math.max(0, this.bagO2 - this.bagO2Drain);
    sound.playSfx('sfx_hit', { rate: hand === 'left' ? 0.96 : 1.08 });

    const img = document.getElementById('bag-img');
    if (img) {
      img.classList.remove('hit-left', 'hit-right');
      void img.offsetWidth;
      img.classList.add(hand === 'left' ? 'hit-left' : 'hit-right');
    }

    const cnt = document.getElementById('bag-count');
    if (cnt) cnt.textContent = `${this.bagPunches} / ${this.bagTarget}`;
    const fb = document.getElementById('bag-feedback');
    if (fb) fb.textContent = hand === 'left' ? 'BAM! LEFT JAB!' : 'POW! RIGHT CROSS!';

    if (this.bagO2 <= 0) {
      this.finishHeavyBagMinigame(true);
      return;
    }
    if (this.bagPunches >= this.bagTarget) {
      this.finishHeavyBagMinigame(false);
    }
  }

  private finishHeavyBagMinigame(gassedOut: boolean): void {
    this.stopAllMinigames();
    const res = gameState.applyHeavyBagResult(
      this.trainWrestlerId,
      this.bagPunches,
      this.bagTarget,
      gassedOut
    );
    const tpl = WRESTLER_TEMPLATES[this.trainWrestlerId];
    sound.playSfx(res.passed ? 'sfx_timing_perfect' : 'sfx_timing_miss');
    if (res.passed) this.getDojoScene()?.celebrateEffect();
    this.trainResultBad = !res.passed;
    this.trainResultText = gassedOut
      ? `GASSED OUT (O2 HIT 0%)! Landed ${this.bagPunches}/${this.bagTarget} — ${tpl?.name}: ${res.statText} (+$${res.cashEarned})`
      : res.passed
      ? `TARGET SMASHED (${this.bagPunches}/${this.bagTarget})!! ${tpl?.name}: ${res.statText} (+$${res.cashEarned})`
      : `TIME UP (${this.bagPunches}/${this.bagTarget})! ${tpl?.name}: ${res.statText} (+$${res.cashEarned})`;
    this.renderOverworldHUD();
  }

  // --- Squat Rack Rock-Band Rhythm Logic ---

  private startSquatRackMinigame(): void {
    const w = gameState.getWrestler(this.trainWrestlerId) ?? gameState.getLeadWrestler();
    const spot = gameState.getSpotterBonus(w.id, 'squat_rack');
    this.squatActive = true;
    this.squatElapsed = 0;
    this.squatHits = 0;
    this.squatPerfects = 0;
    this.squatMisses = 0;
    this.squatWindowMult = spot.rhythmWindowMult;
    this.squatFeedback = 'Time each phase of the squat rep! A=Descend, S=Drive, D=Lockout';
    this.trainResultText = '';

    // Build 4 full squat reps = 12 rhythm notes (0 -> 1 -> 2 pattern with varied tempo)
    const notes: RhythmNote[] = [];
    let t = 1.4;
    let id = 1;
    const step = Math.max(0.46, 0.66 - w.level * 0.03);
    for (let rep = 0; rep < 4; rep++) {
      notes.push({ id: id++, lane: 0, targetTime: t, judged: false });
      t += step;
      notes.push({ id: id++, lane: 1, targetTime: t, judged: false });
      t += step;
      notes.push({ id: id++, lane: 2, targetTime: t, judged: false });
      t += step + 0.35;
    }
    this.squatNotes = notes;
    this.renderOverworldHUD();

    let last = performance.now();
    const travelSec = 1.5; // time for a note to scroll from top to hit line

    const tick = (now: number) => {
      if (!this.squatActive) return;
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      this.squatElapsed += dt;

      const highwayEl = document.getElementById('rhythm-highway');
      const hitY = highwayEl ? Math.max(100, highwayEl.clientHeight - 50) : 176;

      const laneEls = [
        document.getElementById('rhythm-lane-0'),
        document.getElementById('rhythm-lane-1'),
        document.getElementById('rhythm-lane-2'),
      ];
      const laneColors = ['#ff7675', '#ffd447', '#74b9ff'];
      const missThreshold = 0.24 * this.squatWindowMult;

      for (let l = 0; l < 3; l++) {
        if (laneEls[l]) laneEls[l]!.innerHTML = '';
      }

      for (const note of this.squatNotes) {
        if (!note.judged && this.squatElapsed - note.targetTime > missThreshold) {
          note.judged = true;
          note.result = 'miss';
          this.squatMisses += 1;
          sound.playSfx('sfx_timing_miss');
          this.updateSquatHudCounters('MISSED REP PHASE!');
          if (this.squatMisses >= 4) {
            this.finishSquatRackMinigame(true);
            return;
          }
        }
        if (note.judged) continue;

        const timeUntilHit = note.targetTime - this.squatElapsed;
        if (timeUntilHit <= travelSec && timeUntilHit >= -0.25) {
          const progress = 1 - timeUntilHit / travelSec;
          const yPx = Math.round(progress * hitY);
          const el = document.createElement('div');
          el.className = 'rhythm-note';
          el.style.top = `${yPx}px`;
          el.style.background = laneColors[note.lane];
          laneEls[note.lane]?.appendChild(el);
        }
      }

      if (this.squatNotes.every((n) => n.judged)) {
        this.finishSquatRackMinigame(this.squatMisses >= 4);
        return;
      }

      this.squatRaf = requestAnimationFrame(tick);
    };
    this.squatRaf = requestAnimationFrame(tick);
  }

  private handleSquatLaneHit(lane: 0 | 1 | 2): void {
    if (!this.squatActive) return;
    const goodWin = 0.23 * this.squatWindowMult;
    const perfWin = 0.11 * this.squatWindowMult;

    let best: RhythmNote | null = null;
    let bestErr = Infinity;
    for (const n of this.squatNotes) {
      if (n.judged || n.lane !== lane) continue;
      const err = Math.abs(n.targetTime - this.squatElapsed);
      if (err < bestErr) {
        bestErr = err;
        best = n;
      }
    }

    if (best && bestErr <= goodWin) {
      best.judged = true;
      this.squatHits += 1;
      if (bestErr <= perfWin) {
        best.result = 'perfect';
        this.squatPerfects += 1;
        sound.playSfx('sfx_timing_perfect');
        this.updateSquatHudCounters('PERFECT REP PHASE!!');
      } else {
        best.result = 'good';
        sound.playSfx('sfx_menu_confirm');
        this.updateSquatHudCounters('GOOD LIFT!');
      }
    } else {
      this.squatMisses += 1;
      sound.playSfx('sfx_timing_miss');
      this.updateSquatHudCounters('BAD TIMING! BAR WOBBLED!');
      if (this.squatMisses >= 4) {
        this.finishSquatRackMinigame(true);
      }
    }
  }

  private updateSquatHudCounters(msg: string): void {
    const h = document.getElementById('sq-hits');
    const p = document.getElementById('sq-perf');
    const m = document.getElementById('sq-miss');
    const fb = document.getElementById('sq-feedback');
    if (h) h.textContent = String(this.squatHits);
    if (p) p.textContent = String(this.squatPerfects);
    if (m) m.textContent = `${this.squatMisses} / 4`;
    if (fb) fb.textContent = msg;
  }

  private finishSquatRackMinigame(droppedBar: boolean): void {
    this.stopAllMinigames();
    const res = gameState.applySquatRackResult(
      this.trainWrestlerId,
      this.squatHits,
      this.squatNotes.length,
      this.squatPerfects,
      droppedBar
    );
    const tpl = WRESTLER_TEMPLATES[this.trainWrestlerId];
    sound.playSfx(droppedBar ? 'sfx_slam' : 'sfx_timing_perfect');
    if (!droppedBar) this.getDojoScene()?.celebrateEffect();
    this.trainResultBad = droppedBar;
    this.trainResultText = droppedBar
      ? `DROPPED BAR ON NECK!! ${tpl?.name} suffered a ${res.statText}`
      : `SET COMPLETE (${this.squatHits}/${this.squatNotes.length} hits)!! ${tpl?.name}: ${res.statText} (+$${res.cashEarned})`;
    this.renderOverworldHUD();
  }

  // --- Battle UI ---

  private renderBattleUI(): void {
    const snap = this.battleSnap;
    if (!snap) return;

    const activePlayer = snap.players.find((u) => u.uid === snap.activeUnitUid);
    const aliveRivals = snap.rivals.filter((r) => !r.ko && r.activeSlot >= 0 && !r.onApron);
    const target = aliveRivals.find((r) => r.uid === this.battleTargetUid) ?? aliveRivals.find((r) => r.down) ?? aliveRivals[0];
    const targetUid = target?.uid;
    const renderFighter = (u: BattleUISnapshot['players'][number]) => {
      const hpPct = Math.round((u.hp / u.maxHp) * 100);
      const staPct = Math.round((u.sta / u.maxSta) * 100);
      const state = u.ko ? 'OUT' : u.down ? 'BEATEN' : u.onApron ? 'APRON' : u.climbing ? 'CLIMBING' : u.stance === 'down' ? 'DOWN' : u.stance === 'back' ? 'TURNED' : u.stance === 'top' ? 'UP TOP' : u.injury || u.neckInjury ? 'HURT' : '';
      if (slim(u)) {
        return `
        <div class="fighter waiting ${u.ko ? 'ko' : ''}">
          <div class="fighter-name"><span>${u.name}</span></div>
          <div class="bar-track fighter-hp" role="img" aria-label="Health ${u.hp} of ${u.maxHp}"><div class="bar-fill bar-hp ${hpPct < 30 ? 'low' : ''}" style="width:${hpPct}%"></div></div>
        </div>
      `;
      }
      return `
        <div class="fighter ${u.uid === snap.activeUnitUid ? 'active-turn' : ''} ${snap.phase === 'player_menu' && u.uid === targetUid ? 'aimed-at' : ''} ${u.ko ? 'ko' : ''}">
          <div class="fighter-name"><span>${u.name}</span>${state ? `<b>${state}</b>` : ''}</div>
          <div class="bar-track fighter-hp" role="img" aria-label="Health ${u.hp} of ${u.maxHp}"><div class="bar-fill bar-hp ${hpPct < 30 ? 'low' : ''}" style="width:${hpPct}%"></div></div>
          <div class="bar-track fighter-sta" role="img" aria-label="Stamina ${u.sta} of ${u.maxSta}"><div class="bar-fill bar-sta" style="width:${staPct}%"></div></div>
          <div class="fighter-style">${u.styles[0]}</div>
        </div>
      `;
    };
    // With partners on the apron, only the men in the ring get full bars, listed first so nothing jumps about
    const teams = [...snap.players, ...snap.rivals].some((u) => u.onApron);
    function slim(u: BattleUISnapshot['players'][number]): boolean {
      return teams && (u.onApron || u.ko);
    }
    const ringFirst = (side: BattleUISnapshot['players']) => (teams ? [...side].sort((a, b) => Number(slim(a)) - Number(slim(b))) : side);
    // Beaten wrestlers stay listed so the bars never change height during a match
    const listedRivals = snap.match.isGauntlet
      ? snap.rivals.filter((r) => r.activeSlot >= 0).slice(0, 3)
      : snap.rivals;

    const topHtml = `
      <div class="battle-top">
        <div class="fighter-side">${ringFirst(snap.players).map(renderFighter).join('')}</div>
        <div class="battle-info">
          ${snap.match.isGauntlet ? `<span>OUT ${snap.gauntletEliminations}/${snap.gauntletTotal}</span>` : ''}
          <div class="bar-track" role="img" aria-label="Crowd hype ${snap.crowdHype}%"><div class="bar-fill bar-hype" style="width:${snap.crowdHype}%"></div></div>
          <small>${snap.areaMechanicStatus ?? 'CROWD'}</small>
          <button id="btn-battle-mute" class="btn-retro" aria-label="${sound.isMuted() ? 'Turn sound on' : 'Turn sound off'}">${sound.isMuted() ? '🔇' : '🔊'}</button>
        </div>
        <div class="fighter-side rivals">${ringFirst(listedRivals).map(renderFighter).join('')}</div>
      </div>
    `;

    // Before the bell: say how this match is won
    const introHtml =
      snap.phase === 'intro'
        ? `
        <div id="battle-win-card" class="jrpg-box win-card" style="cursor:pointer">
          <div class="win-card-title">${snap.match.name.toUpperCase()}</div>
          <div style="color:var(--cyan);font-weight:700">${snap.match.formatLabel} • ${getFinishRuleLabel(snap.match)}</div>
          <div style="font-size:16px;color:#fff;line-height:1.35">${describeWinCondition(snap.match)}</div>
          <button id="btn-ring-bell" class="btn-retro primary">RING THE BELL</button>
        </div>
      `
        : '';

    // One menu: everything he can do right now, then everything he cannot do yet and why
    const acting = [...snap.players, ...snap.rivals].find((u) => u.uid === snap.activeUnitUid);
    const theirs = acting !== undefined && !activePlayer;
    let cmdHtml = `
      <div class="battle-log" aria-live="polite">
        ${acting && snap.phase !== 'intro' ? `<div class="turn-tag ${theirs ? 'theirs' : ''}">${theirs ? 'THEIR TURN' : 'YOUR TURN'}: ${acting.name}</div>` : ''}
        <div>${snap.logText}</div>
      </div>`;
    if (snap.phase === 'player_menu' && activePlayer && target) {
      this.battleTargetUid = target.uid;
      const battle = this.getBattleScene();
      if (battle) battle.aimedAt = target.uid;
      // What he can do comes first; what he cannot do yet fills the later pages
      const all = battle?.getMenu(target.uid) ?? [];
      const turnKey = `${snap.exchange}:${activePlayer.uid}:${target.uid}:${target.stance}`;
      if (turnKey !== this.menuTurnKey) {
        this.menuTurnKey = turnKey;
        this.menuPage = 0;
      }
      const sorted = [...all.filter((m) => !m.locked), ...all.filter((m) => m.locked)];
      const fits = sorted.length <= this.menuFits;
      const per = fits ? sorted.length : Math.max(1, this.menuFits - 1);
      const pages = Math.max(1, Math.ceil(sorted.length / Math.max(1, per)));
      this.menuPage %= pages;
      const menu = sorted.slice(this.menuPage * per, (this.menuPage + 1) * per);
      cmdHtml = `
        <div class="cmd-head">
          <span>YOUR TURN: ${activePlayer.name} <em>on ${target.name}</em></span>
          <span class="cmd-purse">Stamina ${Math.round(activePlayer.sta)} <b>Momentum ${Math.round(activePlayer.momentum)}</b></span>
        ${
          aliveRivals.length > 1
            ? `<div class="cmd-targets">${aliveRivals
                .map((r) => `<button class="btn-retro ${r.uid === target.uid ? 'primary' : ''}" data-target="${r.uid}">${r.name}</button>`)
                .join('')}</div>`
            : ''
        }
          ${activePlayer.injury ? `<span class="badge-danger">${getInjuryLabel(activePlayer.injury)}</span>` : styleHint(activePlayer, target)}
        </div>
        <div class="cmd-grid cmd-scroll">
          ${menu
            .map(
              (m) => `<button class="cmd-btn ${m.tone ?? ''}" data-menu="${m.key}" ${m.locked ? 'disabled' : ''}>
                <span>${m.label}</span><span class="cmd-sub">${m.locked ?? m.sub}</span>
              </button>`
            )
            .join('')}
          ${pages > 1 ? `<button class="cmd-btn more" data-more><span>More moves</span><span class="cmd-sub">Page ${this.menuPage + 1} of ${pages}</span></button>` : ''}
        </div>
      `;
    }

    // Victory / Defeat modal
    let resultModal = '';
    if ((snap.phase === 'victory' || snap.phase === 'defeat') && snap.result) {
      const r = snap.result;
      const pop = r.popSummary;
      const stakes = r.defeatStakes;
      const moment = r.postMatchMoment;
      resultModal = `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:560px;text-align:center;align-items:center">
            ${r.victory && r.isChampionship ? `<img src="assets/sprites/prop_belt.png" class="title-belt" alt="Championship Belt" />` : ''}
            <h2 class="modal-title" style="color:${r.victory ? 'var(--gold)' : 'var(--crimson)'}">
              ${r.victory ? (r.isDQ ? 'WIN BY DISQUALIFICATION!' : r.isGauntlet ? 'GAUNTLET WINNER!!' : r.isChampionship ? 'NEW CHAMPION!!' : 'MATCH VICTORY!') : r.isDQ ? 'DISQUALIFIED!! (CAUGHT CHEATING)' : 'DEFEATED...'}
            </h2>
            ${r.finishText ? `<div style="font-size:16px;color:var(--cyan);font-weight:700">${r.finishText}</div>` : ''}
            ${r.victory && r.isDQ && snap.match.titleTier ? `<div style="font-size:16px;color:var(--gold)">Titles do not change hands on a disqualification.</div>` : ''}
            <div class="card-meta" style="font-size:16px;color:var(--text)">
              ${
                r.victory
                  ? `Earned <strong style="color:var(--gold)">$${r.cashEarned}</strong>${pop?.championBonusCash ? ` (incl. +$${pop.championBonusCash} Champ Bonus)` : ''} & <strong style="color:var(--cyan)">+${r.xpEarned} XP</strong>!`
                  : `${r.isDQ ? '<strong style="color:var(--crimson)">The referee caught you cheating and called for the bell! (-8 POP)</strong><br/>' : ''}Lost <strong style="color:var(--crimson)">$${stakes?.cashLost ?? 0}</strong>!${
                      stakes?.departedWrestlerName
                        ? `<br/><strong style="color:var(--crimson)">${stakes.departedWrestlerName}</strong> left your stable!`
                        : ''
                    }${
                      stakes?.poachedNames && stakes.poachedNames.length > 0
                        ? `<br/><strong style="color:var(--crimson)">POACHED: ${stakes.poachedNames.join(' & ')}!</strong>`
                        : ''
                    }`
              }
            </div>
            ${
              pop
                ? `<div class="result-stars" aria-label="${pop.stars} out of 5 stars">${'★'.repeat(pop.stars)}<i>${'★'.repeat(5 - pop.stars)}</i></div>
                   <div class="result-line"><b>${pop.ratingLabel}</b> +${pop.popularityGain} popularity</div>
                   <div class="result-note">Close, varied, noisy matches rate higher. Popularity gets you title shots.</div>
                   ${pop.managerNote ? `<div class="result-line">${pop.managerNote}</div>` : ''}
                   ${pop.ruleBreakerPenaltyPct ? `<div class="result-line bad">Known cheat: ${pop.ruleBreakerPenaltyPct}% less pay</div>` : ''}
                   ${pop.unlockedTitleShots.length > 0 ? `<div class="result-line good">You earned a title shot: ${pop.unlockedTitleShots.join(', ')}!</div>` : ''}`
                : ''
            }
            ${moment ? `<div class="result-line">${moment.kind === 'celebration' ? 'You showed respect' : 'You rubbed it in'}: ${moment.moralityDelta >= 0 ? `+${moment.moralityDelta} good guy` : `+${Math.abs(moment.moralityDelta)} bad guy`}, ${moment.popDelta >= 0 ? '+' : ''}${moment.popDelta} popularity</div>` : ''}
            ${r.levelUps.map((l) => `<div class="result-line ${/BROKEN|furious/i.test(l) ? 'bad' : 'good'}">${l}</div>`).join('')}
            <button id="btn-return-dojo" class="btn-retro primary">LEAVE THE RING</button>
          </div>
        </div>
      `;
    }

    this.root.innerHTML = `
      ${topHtml}
      ${introHtml}
      <div class="battle-bottom">
        <div class="jrpg-box cmd-panel">${cmdHtml}</div>
      </div>
      ${resultModal}
    `;

    // Notify BattleScene if the mounted battle HUD/panel bounds changed so arena layout reserves real height
    const bottomEl = this.root.querySelector<HTMLElement>('.battle-bottom');
    const topEl = this.root.querySelector<HTMLElement>('.battle-top');
    const layoutKey = `${Math.round(bottomEl?.getBoundingClientRect().top ?? 0)}:${Math.round(
      topEl?.getBoundingClientRect().bottom ?? 0
    )}`;
    if (layoutKey !== this.lastBattleLayoutKey) {
      this.lastBattleLayoutKey = layoutKey;
      this.game.events.emit('battle-ui-layout');
    }

    const grid = this.root.querySelector<HTMLElement>('.cmd-scroll');
    const cell = grid?.querySelector<HTMLElement>('.cmd-btn');
    if (grid && cell) {
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const rows = Math.max(1, Math.floor((grid.clientHeight + 5) / (cell.offsetHeight + 5)));
      if (columns * rows !== this.menuFits) {
        this.menuFits = columns * rows;
        this.renderBattleUI();
        return;
      }
    }
    this.root.querySelector('[data-more]')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      this.menuPage += 1;
      this.renderBattleUI();
    });

    const firstCmd = this.root.querySelector<HTMLButtonElement>('.cmd-btn:not(:disabled)');
    firstCmd?.classList.add('selected');

    document.getElementById('btn-battle-mute')?.addEventListener('click', () => {
      sound.toggleMute();
      this.renderBattleUI();
    });

    document.getElementById('battle-win-card')?.addEventListener('click', () => {
      this.getBattleScene()?.ringBell();
    });

    document.getElementById('btn-return-dojo')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.getBattleScene()?.returnToDojo();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playSfx('sfx_menu_move');
        this.battleTargetUid = btn.dataset.target!;
        this.renderBattleUI();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-menu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.battleTargetUid) return;
        sound.playSfx('sfx_menu_confirm');
        this.getBattleScene()?.doMenu(btn.dataset.menu!, this.battleTargetUid);
      });
    });
  }
}
