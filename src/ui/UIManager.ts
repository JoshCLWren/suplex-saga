import { describeWinCondition, getFinishRuleLabel, isNoDqMatch } from '../systems/matchRules';
import {
  ALL_WRESTLER_LIST,
  CLOSET_UPGRADES,
  generateRandomStableName,
  ITEMS,
  MANAGERS,
  SHOP_WEAPONS,
  shuffleWrestlerTemplate,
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
import { renderWrestlerPreviewCanvas } from '../systems/characterRenderer';
import { openLookEditor } from './lookEditor';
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
  Archetype,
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

type BattleSubMenu =
  | 'root'
  | 'grapple'
  | 'launch'
  | 'weapon_menu'
  | 'cage_moves'
  | 'more'
  | 'cheat_moves'
  | 'target_strike'
  | 'target_grapple'
  | 'target_pin'
  | 'target_throw'
  | 'target_team'
  | 'target_double_team'
  | 'target_weapon'
  | 'target_area'
  | 'target_cage'
  | 'target_cheat'
  | 'item';

interface RhythmNote {
  id: number;
  lane: 0 | 1 | 2;
  targetTime: number; // seconds from start
  judged: boolean;
  result?: 'perfect' | 'good' | 'miss';
}

/** How well one wrestler's style works on another, in a word or two. */
function styleHint(attacker: { styles: CombatUnit['styles'] }, target: { styles: CombatUnit['styles'] }): string {
  const { multiplier } = getStyleEffectiveness(attacker.styles, target.styles);
  if (multiplier === 1) return '';
  const strong = multiplier > 1;
  const word = strong ? 'STYLE EDGE' : multiplier === 0 ? 'STYLE NO GOOD' : 'STYLE WEAK';
  return `<span class="style-hint" style="color:${strong ? '#5cf08b' : '#ffa07a'}">${word}</span>`;
}

export class UIManager {
  private root: HTMLElement;
  private game: Phaser.Game;
  private talkTarget: { id: string; name: string } | null = null;
  private newsShownUntil = 0;
  private lastOwLayout = '';
  private proximityTarget: DojoInteractable | null = null;
  private battleSnap: BattleUISnapshot | null = null;
  private battleSubMenu: BattleSubMenu = 'root';
  private pendingMoveId: string | null = null;
  private pendingPartnerUid: string | null = null;
  private pendingWeaponUid: string | null = null;
  private pendingCheatKind: 'cheat_strike' | 'cheat_pin' | null = null;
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

  // Draft state
  private draftSelectedId = ALL_WRESTLER_LIST[0].id;
  private draftFilter: 'ALL' | Archetype = 'ALL';
  private draftStableName = generateRandomStableName();
  private draftSwapFeedback = 'Tap the portrait or EDIT LOOK to change hair, mustache, face and gear.';
  private draftProgrammaticScrollUntil = 0;
  private draftScrollRaf = 0;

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
      const prevUid = this.battleSnap?.activeUnitUid;
      const prevPhase = this.battleSnap?.phase;
      this.battleSnap = snap;
      if (snap.phase === 'player_menu' && (prevPhase !== 'player_menu' || prevUid !== snap.activeUnitUid)) {
        this.battleSubMenu = 'root';
        this.pendingMoveId = null;
      }
      this.renderBattleUI();
    });

    this.game.events.on('battle-timing-tick', (pos: number) => {
      const cursor = document.getElementById('battle-timing-cursor');
      if (cursor) {
        cursor.style.left = `${(pos * 100).toFixed(1)}%`;
      }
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

    // Global keyboard shortcuts for minigames, timing bar & menus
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

      if (this.battleSnap?.phase === 'timing') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') {
          e.preventDefault();
          this.getBattleScene()?.confirmTimingPress();
        }
        return;
      }

      if (this.activeModal === 'draft') {
        this.handleDraftKeydown(e);
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyX') {
        if (this.activeModal !== 'none' && this.activeModal !== 'double_cross') {
          sound.playSfx('sfx_menu_move');
          this.closeModal();
        } else if (this.battleSnap?.phase === 'player_menu' && this.battleSubMenu !== 'root') {
          sound.playSfx('sfx_menu_move');
          this.battleSubMenu = 'root';
          this.renderBattleUI();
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

  // --- 64-Wrestler Draft Screen ---

  openDraftScreen(): void {
    this.activeModal = 'draft';
    this.draftSelectedId = ALL_WRESTLER_LIST[0].id;
    this.draftFilter = 'ALL';
    this.draftStableName = generateRandomStableName();
    this.getDojoScene()?.setModalOpen(true);
    this.renderDraftScreen();
  }

  private getFilteredDraftWrestlers(): WrestlerTemplate[] {
    return this.draftFilter === 'ALL'
      ? ALL_WRESTLER_LIST
      : ALL_WRESTLER_LIST.filter((w) => w.archetype === this.draftFilter);
  }

  private getDraftGridColumns(): number {
    const gridEl = document.getElementById('draft-grid');
    if (!gridEl) return 4;
    const cols = window
      .getComputedStyle(gridEl)
      .gridTemplateColumns.split(/\s+/)
      .filter((s) => s && s !== 'none').length;
    return Math.max(1, cols);
  }

  private handleDraftKeydown(e: KeyboardEvent): void {
    const filtered = this.getFilteredDraftWrestlers();
    if (filtered.length === 0) return;

    const currentIdx = Math.max(
      0,
      filtered.findIndex((w) => w.id === this.draftSelectedId)
    );
    const cols = this.getDraftGridColumns();
    let nextIdx = currentIdx;
    let handled = false;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        nextIdx = Math.max(0, currentIdx - 1);
        handled = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        nextIdx = Math.min(filtered.length - 1, currentIdx + 1);
        handled = true;
        break;
      case 'ArrowUp':
      case 'KeyW':
        nextIdx = Math.max(0, currentIdx - cols);
        handled = true;
        break;
      case 'ArrowDown':
      case 'KeyS':
        nextIdx = Math.min(filtered.length - 1, currentIdx + cols);
        handled = true;
        break;
      case 'PageUp':
        nextIdx = Math.max(0, currentIdx - cols * 3);
        handled = true;
        break;
      case 'PageDown':
        nextIdx = Math.min(filtered.length - 1, currentIdx + cols * 3);
        handled = true;
        break;
      case 'Home':
        nextIdx = 0;
        handled = true;
        break;
      case 'End':
        nextIdx = filtered.length - 1;
        handled = true;
        break;
      case 'KeyZ':
      case 'Enter':
      case 'Space': {
        const activeEl = document.activeElement as HTMLElement | null;
        const isOtherControl =
          activeEl &&
          activeEl.tagName === 'BUTTON' &&
          !activeEl.classList.contains('draft-card') &&
          activeEl.id !== 'btn-draft-confirm';
        if (e.code === 'KeyZ' || !isOtherControl) {
          e.preventDefault();
          document.getElementById('btn-draft-confirm')?.click();
        }
        return;
      }
      default:
        return;
    }

    if (handled) {
      e.preventDefault();
      const target = filtered[nextIdx];
      if (target) {
        this.selectDraftWrestler(target.id, {
          scrollIntoView: true,
          behavior: 'smooth',
          playSound: nextIdx !== currentIdx,
        });
      }
    }
  }

  private drawDraftPreview(sel: WrestlerTemplate): void {
    const canvas = document.getElementById('draft-preview-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    renderWrestlerPreviewCanvas(canvas, sel.appearance, 0);
  }

  private updateDraftSpotlight(sel: WrestlerTemplate): void {
    const filtered = this.getFilteredDraftWrestlers();
    const posIdx = Math.max(0, filtered.findIndex((w) => w.id === sel.id));

    const nameEl = document.getElementById('draft-spotlight-name');
    if (nameEl) {
      nameEl.textContent = `#${sel.draftNumber} ${sel.name.toUpperCase()} — "${sel.nickname}" (${sel.heightLabel})`;
    }

    const metaEl = document.getElementById('draft-spotlight-meta');
    if (metaEl) {
      metaEl.innerHTML = `${renderStyleBadgesHtml(sel.styles)} • Finisher: <strong style="color:var(--gold)">${sel.moves[2]?.name ?? 'Suplex'}</strong> • Spotter: <strong style="color:var(--emerald)">${sel.spotterScore}/10</strong>`;
    }

    const statsEl = document.getElementById('draft-spotlight-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <span>HP: <strong>${sel.baseStats.maxHp}</strong></span>
        <span>STA: <strong>${sel.baseStats.maxSta}</strong></span>
        <span>STR: <strong>${sel.baseStats.strike}</strong></span>
        <span>GRP: <strong>${sel.baseStats.grapple}</strong></span>
        <span>DEF: <strong>${sel.baseStats.def}</strong></span>
        <span>SPD: <strong>${sel.baseStats.spd}</strong></span>
      `;
    }

    const portraitBox = document.getElementById('draft-portrait-box');
    if (portraitBox) {
      portraitBox.style.borderColor = sel.accentColor;
      portraitBox.style.background = `radial-gradient(circle at 50% 60%, ${sel.accentColor}44 0%, rgba(8, 14, 38, 0.95) 75%)`;
    }

    const counterEl = document.getElementById('draft-focus-counter');
    if (counterEl) {
      counterEl.textContent = `SELECTED: #${sel.draftNumber} ${sel.name.toUpperCase()} (${posIdx + 1} / ${filtered.length})`;
    }

    const confirmBtn = document.getElementById('btn-draft-confirm');
    if (confirmBtn) {
      confirmBtn.textContent = `DRAFT ${sel.name.toUpperCase()} ✓`;
    }

    this.drawDraftPreview(sel);
  }

  private scrollDraftCardIntoView(cardEl: HTMLElement, behavior: ScrollBehavior): void {
    const scrollEl = document.getElementById('draft-roster-scroll');
    if (!scrollEl) return;

    const containerRect = scrollEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const cardCenterInScroll =
      scrollEl.scrollTop + (cardRect.top - containerRect.top) + cardRect.height / 2;
    const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    const targetTop = Math.max(
      0,
      Math.min(maxScroll, cardCenterInScroll - scrollEl.clientHeight / 2)
    );

    this.draftProgrammaticScrollUntil =
      performance.now() + (behavior === 'smooth' ? 450 : 80);
    scrollEl.scrollTo({ top: targetTop, behavior });
  }

  private selectDraftWrestler(
    id: string,
    opts: { scrollIntoView?: boolean; behavior?: ScrollBehavior; playSound?: boolean } = {}
  ): void {
    const sel = WRESTLER_TEMPLATES[id];
    if (!sel) return;

    const changed = this.draftSelectedId !== id;
    this.draftSelectedId = id;

    if (opts.playSound && changed) {
      sound.playSfx('sfx_menu_move');
    }

    let selectedCard: HTMLElement | null = null;
    document.querySelectorAll<HTMLElement>('[data-draft-pick]').forEach((card) => {
      const isSelected = card.dataset.draftPick === id;
      card.classList.toggle('selected', isSelected);
      card.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) selectedCard = card;
    });

    this.updateDraftSpotlight(sel);

    if (opts.scrollIntoView !== false && selectedCard) {
      this.scrollDraftCardIntoView(selectedCard, opts.behavior ?? 'smooth');
    }
  }

  private syncDraftFocusFromScroll(): void {
    if (performance.now() < this.draftProgrammaticScrollUntil) return;

    const scrollEl = document.getElementById('draft-roster-scroll');
    if (!scrollEl) return;

    const containerRect = scrollEl.getBoundingClientRect();
    if (containerRect.height <= 0) return;

    const cards = Array.from(scrollEl.querySelectorAll<HTMLElement>('[data-draft-pick]'));
    if (cards.length === 0) return;

    const selectedCard = cards.find((c) => c.dataset.draftPick === this.draftSelectedId);
    const pad = 10;
    let preferredCenterX = containerRect.left + containerRect.width / 2;

    if (selectedCard) {
      const selRect = selectedCard.getBoundingClientRect();
      preferredCenterX = selRect.left + selRect.width / 2;
      const isFullyVisible =
        selRect.top >= containerRect.top + pad && selRect.bottom <= containerRect.bottom - pad;
      if (isFullyVisible) return;
    }

    // Selected card scrolled out of the visible viewport — bring the centered visible card into focus
    const viewportCenterY = containerRect.top + containerRect.height / 2;
    let bestCard: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const card of cards) {
      const r = card.getBoundingClientRect();
      if (r.bottom < containerRect.top || r.top > containerRect.bottom) continue;
      const cy = r.top + r.height / 2;
      const cx = r.left + r.width / 2;
      const score = Math.abs(cy - viewportCenterY) + Math.abs(cx - preferredCenterX) * 0.15;
      if (score < bestScore) {
        bestScore = score;
        bestCard = card;
      }
    }

    const bestId = bestCard?.dataset.draftPick;
    if (bestId && bestId !== this.draftSelectedId) {
      this.selectDraftWrestler(bestId, { scrollIntoView: false, playSound: false });
    }
  }

  private renderDraftScreen(): void {
    const archetypes: Array<'ALL' | Archetype> = [
      'ALL',
      'All-Rounder',
      'Powerhouse',
      'High-Flyer',
      'Technician',
      'Brawler',
      'Submissionist',
      'Showman',
      'Giant',
    ];

    const filtered = this.getFilteredDraftWrestlers();
    if (
      filtered.length > 0 &&
      !filtered.some((w) => w.id === this.draftSelectedId)
    ) {
      this.draftSelectedId = filtered[0].id;
    }

    const sel = WRESTLER_TEMPLATES[this.draftSelectedId] ?? filtered[0] ?? ALL_WRESTLER_LIST[0];
    const selIdx = Math.max(0, filtered.findIndex((w) => w.id === sel.id));
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;

    const filterHtml = archetypes
      .map(
        (a) =>
          `<button class="filter-pill ${this.draftFilter === a ? 'active' : ''}" data-draft-filter="${a}">${a}</button>`
      )
      .join('');

    const cardsHtml = filtered
      .map(
        (w) => `
        <button
          class="draft-card ${w.id === sel.id ? 'selected' : ''}"
          style="border-left-color:${w.accentColor}"
          data-draft-pick="${w.id}"
          role="option"
          aria-selected="${w.id === sel.id ? 'true' : 'false'}"
        >
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:12px;color:${w.accentColor}">
            <span>NO. ${w.draftNumber}</span>
            <span class="draft-focus-tag">✓ SELECTED</span>
            <span class="draft-card-height">${w.heightLabel}</span>
          </div>
          <div class="draft-card-name" style="font-size:14px;font-weight:700;color:var(--gold);line-height:1.25">${w.name}</div>
          <div class="draft-card-arch" style="font-size:12px;color:var(--muted)">${w.archetype}</div>
          <div class="draft-card-stats" style="font-size:12px;color:#d6e6ff">STR ${w.baseStats.strike} • GRP ${w.baseStats.grapple}</div>
        </button>
      `
      )
      .join('');

    this.root.innerHTML = `
      <div class="modal-backdrop" style="padding:8px">
        <div id="draft-modal-panel" class="jrpg-box modal-panel draft-modal-panel">
          <div class="modal-header" style="padding-bottom:6px;flex-shrink:0">
            <h2 class="modal-title" style="font-size:clamp(14px,2.2vw,18px)">64-WRESTLER DRAFT — PICK YOUR CAPTAIN</h2>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span style="font-size:13px;color:var(--cyan)">TEAM: <strong id="draft-team-name" style="color:var(--gold)">${this.draftStableName}</strong></span>
              <button id="btn-reroll-team" class="btn-retro hud-btn-sm" style="min-height:36px;padding:4px 10px">REROLL TEAM</button>
            </div>
          </div>

          <div id="draft-spotlight" class="jrpg-card active-card draft-spotlight">
            <div id="draft-portrait-box" class="draft-portrait-box" role="button" title="Edit this wrestler's look">
              <canvas id="draft-preview-canvas" width="264" height="324"></canvas>
            </div>
            <div class="draft-spotlight-info">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <span class="badge-good">SELECTED CAPTAIN</span>
                <div id="draft-spotlight-name" class="card-title" style="font-size:16px">#${sel.draftNumber} ${sel.name.toUpperCase()} — "${sel.nickname}" (${sel.heightLabel})</div>
              </div>
              <div id="draft-spotlight-meta" class="card-meta" style="font-size:13px">${sel.archetype} • Finisher: <strong style="color:var(--gold)">${sel.moves[2]?.name ?? 'Suplex'}</strong> • Spotter: <strong style="color:var(--emerald)">${sel.spotterScore}/10</strong></div>
              <div id="draft-spotlight-stats" class="draft-stats-strip">
                <span>HP: <strong>${sel.baseStats.maxHp}</strong></span>
                <span>STA: <strong>${sel.baseStats.maxSta}</strong></span>
                <span>STR: <strong>${sel.baseStats.strike}</strong></span>
                <span>GRP: <strong>${sel.baseStats.grapple}</strong></span>
                <span>DEF: <strong>${sel.baseStats.def}</strong></span>
                <span>SPD: <strong>${sel.baseStats.spd}</strong></span>
              </div>
              <div id="draft-swap-hint" style="font-size:12px;color:var(--cyan);margin-top:2px">✦ ${this.draftSwapFeedback}</div>
            </div>
            <div class="draft-spotlight-actions">
              <button id="btn-draft-confirm" class="btn-retro primary hud-btn-sm" style="min-height:42px">DRAFT ${sel.name.toUpperCase()} ✓</button>
              <button id="btn-edit-look" class="btn-retro hud-btn-sm" style="min-height:36px">EDIT LOOK</button>
              <button id="btn-shuffle-wrestler" class="btn-retro hud-btn-sm" style="min-height:36px" title="Randomize this wrestler's name, stats, style & appearance">REROLL WRESTLER</button>
            </div>
          </div>

          <div class="draft-toolbar">
            <div class="draft-filter-row">${filterHtml}</div>
            <div class="draft-status-bar">
              <span id="draft-focus-counter" style="color:var(--gold);font-weight:700">SELECTED: #${sel.draftNumber} ${sel.name.toUpperCase()} (${selIdx + 1} / ${filtered.length})</span>
              <span style="overflow-wrap:break-word;white-space:normal">${isTouch ? 'TAP CARD TO SELECT • TAP DRAFT TO CONFIRM' : 'CLICK CARD TO SELECT • CLICK DRAFT BUTTON OR ENTER TO CONFIRM'}</span>
            </div>
          </div>

          <div id="draft-roster-scroll" class="draft-roster-scroll" role="listbox" aria-label="64-Wrestler Roster">
            <div id="draft-grid" class="draft-grid">${cardsHtml}</div>
          </div>
        </div>
      </div>
    `;

    this.updateDraftSpotlight(sel);

    const scrollEl = document.getElementById('draft-roster-scroll');
    const modalPanel = document.getElementById('draft-modal-panel');
    const portraitBox = document.getElementById('draft-portrait-box');

    const openEditor = () => {
      const current = WRESTLER_TEMPLATES[this.draftSelectedId];
      if (!current) return;
      sound.playSfx('sfx_menu_confirm');
      openLookEditor(current, (updated) => {
        gameState.saveCustomAppearance(updated.id, updated.appearance);
        this.updateDraftSpotlight(updated);
        const card = document.querySelector<HTMLElement>(`[data-draft-pick="${updated.id}"]`);
        if (card) card.style.borderLeftColor = updated.accentColor;
      });
    };
    portraitBox?.addEventListener('click', openEditor);
    document.getElementById('btn-edit-look')?.addEventListener('click', openEditor);

    scrollEl?.addEventListener(
      'scroll',
      () => {
        if (this.draftScrollRaf) cancelAnimationFrame(this.draftScrollRaf);
        this.draftScrollRaf = requestAnimationFrame(() => {
          this.draftScrollRaf = 0;
          this.syncDraftFocusFromScroll();
        });
      },
      { passive: true }
    );

    modalPanel?.addEventListener(
      'wheel',
      (e) => {
        if (!scrollEl) return;
        if (scrollEl.contains(e.target as Node)) return;
        e.preventDefault();
        scrollEl.scrollTop += e.deltaY;
      },
      { passive: false }
    );

    document.getElementById('btn-reroll-team')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      this.draftStableName = generateRandomStableName();
      const teamEl = document.getElementById('draft-team-name');
      if (teamEl) teamEl.textContent = this.draftStableName;
    });

    document.getElementById('btn-shuffle-wrestler')?.addEventListener('click', () => {
      sound.playSfx('sfx_train');
      const current = WRESTLER_TEMPLATES[this.draftSelectedId];
      if (!current) return;
      shuffleWrestlerTemplate(current.id);
      const updated = WRESTLER_TEMPLATES[current.id];
      if (updated) {
        gameState.saveCustomAppearance(updated.id, updated.appearance);
        this.draftSwapFeedback = `REROLLED SLOT #${updated.draftNumber} → ${updated.name.toUpperCase()} (NEW NAME, STATS & LOOK)!`;
        const hintEl = document.getElementById('draft-swap-hint');
        if (hintEl) hintEl.textContent = `✦ ${this.draftSwapFeedback}`;
        this.updateDraftSpotlight(updated);
        const cardEl = scrollEl?.querySelector<HTMLElement>(`[data-draft-pick="${updated.id}"]`);
        if (cardEl) {
          cardEl.style.borderLeftColor = updated.accentColor;
          const nameEl = cardEl.querySelector<HTMLElement>('.draft-card-name');
          const archEl = cardEl.querySelector<HTMLElement>('.draft-card-arch');
          const heightEl = cardEl.querySelector<HTMLElement>('.draft-card-height');
          const statsEl = cardEl.querySelector<HTMLElement>('.draft-card-stats');
          if (nameEl) nameEl.textContent = updated.name;
          if (archEl) archEl.textContent = updated.archetype;
          if (heightEl) heightEl.textContent = updated.heightLabel;
          if (statsEl) statsEl.textContent = `STR ${updated.baseStats.strike} • GRP ${updated.baseStats.grapple}`;
        }
      }
    });

    document.querySelectorAll<HTMLButtonElement>('[data-draft-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playSfx('sfx_menu_move');
        this.draftFilter = btn.dataset.draftFilter as 'ALL' | Archetype;
        this.renderDraftScreen();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-draft-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pickId = btn.dataset.draftPick;
        if (!pickId) return;
        this.selectDraftWrestler(pickId, {
          scrollIntoView: true,
          behavior: 'smooth',
          playSound: true,
        });
      });
    });

    document.getElementById('btn-draft-confirm')?.addEventListener('click', async () => {
      sound.playSfx('sfx_bell');
      const chosenTpl = WRESTLER_TEMPLATES[this.draftSelectedId];
      await gameState.startDraftedGame(this.draftSelectedId, this.draftStableName);
      if (chosenTpl) {
        gameState.saveCustomAppearance(chosenTpl.id, chosenTpl.appearance);
      }
      this.trainWrestlerId = this.draftSelectedId;
      gameState.screen = 'playing';
      gameState.startAutoSave();
      this.activeModal = 'none';
      const dojo = this.getDojoScene();
      dojo?.refreshPlayerSprite(true);
      dojo?.rebuildDojoScouts();
      dojo?.setModalOpen(false);
      this.syncTouchControls();
      this.renderOverworldHUD();
    });

    requestAnimationFrame(() => {
      const initialCard = scrollEl?.querySelector<HTMLElement>(
        `[data-draft-pick="${sel.id}"]`
      );
      if (initialCard) {
        this.scrollDraftCardIntoView(initialCard, 'auto');
      }
    });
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
    const dpad = this.root.querySelector('.v-dpad')?.getBoundingClientRect();
    const layout = {
      top: Math.ceil(top),
      bottom: Math.floor(dpad?.top ?? row?.top ?? window.innerHeight),
      left: dpad ? Math.ceil(dpad.right) : 0,
      right: dpad ? Math.floor(window.innerWidth - 148) : window.innerWidth,
    };
    const key = JSON.stringify(layout);
    if (key === this.lastOwLayout) return;
    this.lastOwLayout = key;
    this.game.events.emit('ow-ui-layout', layout);
  }

  renderOverworldHUD(): void {
    if (gameState.screen === 'draft') {
      this.renderDraftScreen();
      return;
    }
    if (gameState.screen !== 'playing') return;

    if (this.activeModal === 'none' && this.tryOpenPendingDoubleCross()) {
      return;
    }

    if (this.activeModal !== 'none') {
      this.root.innerHTML = this.renderActiveModalHtml();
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
            <div style="color:var(--gold);font-weight:700;font-size:15px">▸ ${this.proximityTarget.label}</div>
            <div style="color:#dce7ff;font-size:12px">${this.proximityTarget.sublabel}</div>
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
          <div class="v-dpad" id="v-dpad" aria-label="Movement D-Pad">
            <button class="dpad-btn dpad-up" data-dpad="up" aria-label="Move Up">▲</button>
            <button class="dpad-btn dpad-down" data-dpad="down" aria-label="Move Down">▼</button>
            <button class="dpad-btn dpad-left" data-dpad="left" aria-label="Move Left">◀</button>
            <button class="dpad-btn dpad-right" data-dpad="right" aria-label="Move Right">▶</button>
            <div class="dpad-center"></div>
          </div>
          ${rightPadHtml}
        </div>
      `;
    } else {
      // Clean compact desktop action strip
      bottomControlsHtml = `
        <div class="ow-desktop-actions">
          ${
            d.inJail && js
              ? `<span class="jrpg-box" style="padding:8px 12px;font-size:13px;color:#ff8a93;font-weight:700;border-color:var(--crimson)">⛓ SENTENCE ${jailClock} (#${js.offenseNumber})</span>
                 <button id="btn-ow-cellmate" class="btn-retro gold hud-btn-sm">CELLMATE</button>
                 <button id="btn-ow-breakout" class="btn-retro primary hud-btn-sm">BREAKOUT / BAIL</button>`
              : `${
                  pHp && pHp.hp < pHp.maxHp
                    ? `<span class="jrpg-box" style="padding:8px 10px;font-size:13px;color:#ff8a93;font-weight:700">HP ${pHp.hp}/${pHp.maxHp}</span>`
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

    this.root.innerHTML = `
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

    this.reportOverworldLayout();

    // Wire Virtual D-pad pointer events for smooth mobile steering
    const dpadEl = document.getElementById('v-dpad');
    if (dpadEl) {
      const activeDirs = new Set<string>();
      const pushVec = () => {
        let vx = 0;
        let vy = 0;
        if (activeDirs.has('left')) vx -= 1;
        if (activeDirs.has('right')) vx += 1;
        if (activeDirs.has('up')) vy -= 1;
        if (activeDirs.has('down')) vy += 1;
        this.getDojoScene()?.setVirtualMove(vx, vy);
      };
      dpadEl.querySelectorAll<HTMLButtonElement>('[data-dpad]').forEach((btn) => {
        const dir = btn.dataset.dpad!;
        const start = (e: Event) => {
          e.preventDefault();
          sound.unlock();
          activeDirs.add(dir);
          btn.classList.add('pressed');
          pushVec();
        };
        const stop = (e: Event) => {
          e.preventDefault();
          activeDirs.delete(dir);
          btn.classList.remove('pressed');
          pushVec();
        };
        btn.addEventListener('pointerdown', start);
        btn.addEventListener('pointerup', stop);
        btn.addEventListener('pointercancel', stop);
        btn.addEventListener('pointerleave', stop);
      });
    }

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
                <span style="font-size:13px;color:${held ? 'var(--emerald)' : 'var(--gold)'}">${held ? 'CHAMPION!' : `HOLDER: ${holder.name}`}</span>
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
                <span style="font-size:13px;color:var(--cyan)">${st.wins}W-${st.losses}L • ${availCount} READY</span>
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
            <div class="modal-title" style="font-size:15px">CHAMPIONSHIP TIERS (POPULARITY: ${d.popularity} | CASH: $${d.cash})</div>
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
            <div class="modal-title" style="font-size:15px;margin-top:4px">RANKED RIVAL STABLES</div>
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
              <span style="font-size:13px;color:var(--muted)">${m.title}</span>
            </div>
            <div style="font-size:13px;color:var(--emerald)"><strong>BONUS:</strong> ${m.bonusText}</div>
            <div style="font-size:13px;color:#ff8a93"><strong>DRAWBACK:</strong> ${m.drawbackText}</div>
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
            <div class="card-meta" style="font-size:15px;color:var(--text)">
              <strong>${js?.reason ?? 'Arrested by County Police!'}</strong><br/>
              You are now locked inside <strong>Cell #2</strong> with cellmate <strong style="color:var(--gold)">${cmName}</strong>!
            </div>
            <div class="jrpg-card active-card" style="text-align:left">
              <div class="stat-row"><span>OFFENSE # (FIBONACCI)</span><strong style="color:var(--gold)">#${js?.offenseNumber ?? 1} (${js?.baseMinutes ?? 3} min base)</strong></div>
              <div class="stat-row"><span>BABYFACE / MORALITY BUFF</span><strong style="color:var(--emerald)">${js && js.reductionPct > 0 ? `-${js.reductionPct}% SENTENCE TIME!` : '0% (Raise Face Meter for reductions!)'}</strong></div>
              <div class="stat-row"><span>REMAINING SENTENCE</span><strong style="color:#ff8a93">${clock}</strong></div>
            </div>
            <div style="font-size:12px;color:var(--muted)">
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
      const aff = js?.cellmateAffinity ?? 0;
      const statusCol = status === 'friend' ? 'var(--emerald)' : status === 'enemy' ? 'var(--crimson)' : 'var(--gold)';
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:560px;text-align:center">
            <div class="modal-header">
              <h2 class="modal-title" style="color:var(--gold)">CELL #2 CELLMATE — ${cmTpl.name.toUpperCase()}</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
            </div>
            <div style="margin:-4px 0 2px">${renderStyleBadgesHtml(cmTpl.styles)}</div>
            <div class="jrpg-card" style="text-align:left">
              <div class="stat-row"><span>RELATIONSHIP</span><strong style="color:${statusCol}">${status.toUpperCase()} (Affinity ${aff})</strong></div>
              <div class="stat-row"><span>ARCHETYPE</span><span>${cmTpl.archetype} (${cmTpl.heightLabel})</span></div>
            </div>
            <div class="card-meta" style="font-size:14px;color:var(--text)">
              ${
                status === 'friend'
                  ? `"We're tight now, champ. Need backup in here, I got you."`
                  : status === 'enemy'
                  ? `"Keep looking at me like that and we're throwing hands right on this concrete!"`
                  : `"New meat in Cell #2, huh? You gonna be cool or we got a problem?"`
              }
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button id="btn-cellmate-befriend" class="btn-retro gold">SHARE SNACKS & TALK WRESTLING (+28 Affinity • +3 FACE)</button>
              <button id="btn-cellmate-antagonize" class="btn-retro">SHOVE OFF BUNK / ANTAGONIZE (-32 Affinity • +4 HEEL)</button>
              <button id="btn-cellmate-fight" class="btn-retro primary">ATTACK CELLMATE (PRISON BRAWL!)</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'cop_confrontation') {
      const d = gameState.data;
      const ownBail = 40 + d.wantedLevel * 15;
      const bribeCost = 65 + d.wantedLevel * 20;
      const cmName = d.jailSentence
        ? WRESTLER_TEMPLATES[d.jailSentence.cellmateId]?.name ?? 'your cellmate'
        : 'an inmate';
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:600px;text-align:center;border-color:#3b82f6">
            <div class="modal-header">
              <h2 class="modal-title" style="color:#60a5fa">🚨 COP WRESTLERS INTERCEPT YOU!!</h2>
              <button id="btn-close-modal" class="btn-retro hud-btn-sm">BACK TO CELL</button>
            </div>
            <div class="card-meta" style="font-size:14px;color:var(--text)">
              <strong style="color:#60a5fa">Officer Ironclad</strong> and <strong style="color:#60a5fa">Sgt. Nightstick</strong> slam their nightsticks against the bars and gang up on you!<br/><br/>
              <em>"Trying to break out, tough guy? We'll let you walk early — if you take one of our stipulations, or pay your bail!"</em>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button id="btn-cop-bribe" class="btn-retro gold" ${d.cash >= bribeCost ? '' : 'disabled'}>
                1. BRIBE COP WRESTLERS ($${bribeCost}) — Instant Release (+10 HEEL)
              </button>
              <button id="btn-cop-match" class="btn-retro primary">
                2. WIN COP WRESTLER PAROLE MATCH — Beat Officer Ironclad & Sgt. Nightstick for Early Release!
              </button>
              <button id="btn-cop-prison-hit" class="btn-retro" style="border-color:var(--crimson);color:#ffb8c0">
                3. DIRTY STIPULATION: ATTACK ${cmName.toUpperCase()} IN PRISON (+12 HEEL • Win = Early Release!)
              </button>
              <button id="btn-pay-own-bail" class="btn-retro">
                4. PAY OFFICIAL BAIL ($${Math.min(d.cash, ownBail)} — Always Available!)
              </button>
            </div>
          </div>
        </div>
      `;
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
                      <div style="font-size:12px;color:var(--muted)">Locked in cell — unavailable for matches until freed!</div>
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
                <div style="font-size:13px;color:var(--muted)">POLICE HEAT / WANTED LEVEL • FACE REDUCTION BUFF: -${faceRed}%</div>
                <div style="font-size:16px;font-weight:700;color:${d.wantedLevel > 0 ? '#ff6b6b' : 'var(--emerald)'}">${wantedStars}</div>
                <div style="font-size:12px;color:var(--muted)">Fibonacci sentences scale 3m → 5m → 8m → 13m → 21m per offense. High Face Meter cuts sentence time!</div>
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
                : `<div class="card-meta" style="font-size:14px;color:var(--text)">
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
              <span style="font-size:13px;color:${equipped ? 'var(--emerald)' : 'var(--muted)'}">${equipped ? 'EQUIPPED' : owned ? 'OWNED' : `$${c.cost}`}</span>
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
              <div class="modal-title" style="font-size:15px">TEAM COLOR SCHEME (DOJO & RING)</div>
              <div class="card-grid">${colorCards}</div>
              <div class="modal-title" style="font-size:15px;margin-top:4px">STABLE OUTFIT / THEME</div>
              <div class="card-grid">${outfitCards}</div>
              <div class="modal-title" style="font-size:15px;margin-top:4px">ENTRANCE UPGRADES (+POPULARITY)</div>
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
            <div style="font-size:12px;color:var(--emerald)"><strong>2x SUPER:</strong> ${m.strong.length > 0 ? m.strong.join(', ') : 'None'}</div>
            <div style="font-size:12px;color:#ffa94d"><strong>0.5x RESIST:</strong> ${m.weak.length > 0 ? m.weak.join(', ') : 'None'}</div>
            ${m.immune.length > 0 ? `<div style="font-size:12px;color:#94a3b8"><strong>0x IMMUNE:</strong> ${m.immune.join(', ')}</div>` : ''}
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
                <div style="font-size:12px;color:#e5b8ff;letter-spacing:0.8px;font-weight:700">MANAGER BUFFS & DRAWBACKS INSPECTOR</div>
                <div style="font-size:16px;font-weight:700;color:${inspected.accentColor}">
                  #${inspected.rank} ${inspected.name}${inspected.isPlayer ? ' (YOUR STABLE)' : ''} —
                  ${
                    inspectedMgr
                      ? `<span style="color:${inspectedMgr.accentColor}">${inspectedMgr.name}</span> <span style="font-size:13px;color:var(--muted)">(${inspectedMgr.title})</span>`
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
              return `<div style="font-size:12px;color:#dce7ff;display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.06)">
                <span>${idx === 0 ? '★ ' : '• '}<strong>${tpl.name}</strong> (${tpl.heightLabel})</span>
                <span style="color:var(--muted)">${tpl.archetype}</span>
              </div>`;
            })
            .join('');
          return `
            <div class="jrpg-card ${r.isPlayer || isSel ? 'active-card' : ''}" style="border-left:4px solid ${r.accentColor}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span class="card-title" style="color:${r.accentColor}">#${r.rank} ${r.name}${r.isPlayer ? ' (YOU)' : ''}</span>
                <span style="font-size:12px;color:var(--cyan)">${r.wins}W-${r.losses}L</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#f3d9fa">
                <span><strong>MANAGER:</strong> ${mgr ? `${mgr.name} (${mgr.title})` : '<span style="color:var(--muted)">None</span>'}</span>
                <button class="inspect-pill ${isSel ? 'active' : ''}" data-inspect-stable="${r.id}">INSPECT MGR</button>
              </div>
              <div style="margin-top:2px">${membersHtml}</div>
            </div>
          `;
        })
        .join('');

      const newsItems = gameState.data.recentNews
        .map((n) => `<div style="font-size:13px;color:#d6e6ff;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.08)">• ${n}</div>`)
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
              <div class="modal-title" style="font-size:14px;margin-bottom:4px">PHYSICAL CHAMPIONSHIPS</div>
              ${renderChampionshipsBoardHtml()}
              ${inspectorHtml}
              <div class="table-scroll">
                <table class="rank-table">
                  <thead><tr><th>RK</th><th>STABLE</th><th>REC</th><th>PTS</th><th>MANAGER</th><th>TITLES</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
              <div class="modal-title" style="font-size:14px;margin-top:4px">ALL STABLES — ROSTERS & MANAGERS</div>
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
                <span style="color:var(--cyan);font-size:14px">${isLocked ? '<span class="badge-danger">IN JAIL</span>' : `LV ${w.level}`}</span>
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
                    ? `<span style="font-size:12px;color:var(--gold);align-self:center">★ CAPTAIN</span>`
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
                      <span style="font-size:12px;color:var(--gold)">USES ${ow.durability}/${ow.maxDurability}</span>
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
              <div class="stat-row" style="font-size:13px;color:var(--cyan)">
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
              <div class="modal-title" style="font-size:15px;margin-top:4px">YOUR WEAPON ARSENAL (${d.weapons.length}/12)</div>
              <div class="card-grid">${arsenalCards}</div>
              <div class="modal-title" style="font-size:15px;margin-top:4px">HARDCORE WEAPONS SHOP</div>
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
              <div class="modal-title" style="font-size:15px;margin-top:4px">DOJO SUPPLY SHOP</div>
              <div class="card-grid">${shopCards}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'post_fight' && this.modalPayload.postFight) {
      const pf = this.modalPayload.postFight;
      const tpl = WRESTLER_TEMPLATES[pf.wrestlerId] ?? ALL_WRESTLER_LIST[1];
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:540px;text-align:center">
            <h2 class="modal-title" style="color:var(--gold)">OVERWORLD KNOCKOUT!!</h2>
            <div class="card-meta" style="font-size:15px;color:var(--text)">
              You knocked out <strong style="color:var(--gold)">${tpl.name}</strong> in <strong>${pf.roomId.toUpperCase()}</strong>!<br/><br/>
              Will you <strong>ROB</strong> them while they're down, or <strong>SPARE</strong> them and walk away?
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:6px">
              <button id="btn-postfight-rob" class="btn-retro primary">
                ROB THEM (~$${pf.robCash}) • +15 HEEL • -8 POP • ${Math.round(pf.arrestRisk * 100)}% JAIL RISK
              </button>
              <button id="btn-postfight-spare" class="btn-retro gold">
                SPARE & WALK AWAY (+8 FACE • MERCIFUL)
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'infighting' && this.modalPayload.infighting) {
      const inf = this.modalPayload.infighting;
      const nameA = WRESTLER_TEMPLATES[inf.fighterAId]?.name ?? 'Wrestler A';
      const nameB = WRESTLER_TEMPLATES[inf.fighterBId]?.name ?? 'Wrestler B';
      const warnTargetId = this.pendingExpelWarningId;
      const warnPromises = warnTargetId ? gameState.getProtectTeammatePromisesForTarget(warnTargetId) : [];
      const warnHtml =
        warnTargetId && warnPromises.length > 0
          ? `<div class="jrpg-card" style="border-color:var(--crimson);background:rgba(127,29,29,0.55);color:#ffd4d8;font-size:13px">
               <strong>WARNING!</strong> Expelling <strong>${WRESTLER_TEMPLATES[warnTargetId]?.name ?? 'this wrestler'}</strong> will IMMEDIATELY BREAK
               <strong>${warnPromises.map((p) => p.requesterName).join(', ')}</strong>'s Protect Teammate promise and trigger a betrayal!
               Click the Expel button again to confirm.
             </div>`
          : '';
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:560px;text-align:center">
            <h2 class="modal-title" style="color:var(--crimson)">STABLE INFIGHTING!!</h2>
            <div class="card-meta" style="font-size:15px;color:var(--text)">
              <strong style="color:var(--gold)">${nameA}</strong> and <strong style="color:var(--cyan)">${nameB}</strong> are throwing hands in your own crew! How do you handle it?
            </div>
            ${warnHtml}
            <div style="display:flex;flex-direction:column;gap:7px;margin-top:6px">
              <button class="btn-retro gold" data-resolve-infight="reconcile">ATTEMPT RECONCILIATION (+18 Pair Affinity • +12 Loyalty • +10 FACE)</button>
              <button class="btn-retro" data-resolve-infight="break_up">PHYSICALLY BREAK UP FIGHT (+10 Pair Affinity • +8 Loyalty • +7 FACE)</button>
              <button class="btn-retro" data-resolve-infight="side_a">SIDE WITH ${nameA.toUpperCase()} (+18 ${nameA.split(' ')[0]} / -24 ${nameB.split(' ')[0]})</button>
              <button class="btn-retro" data-resolve-infight="side_b">SIDE WITH ${nameB.toUpperCase()} (+18 ${nameB.split(' ')[0]} / -24 ${nameA.split(' ')[0]})</button>
              <button class="btn-retro primary" data-resolve-infight="let_fight">IGNORE IT (-22 Pair Affinity • -10 Loyalty • +8 HEEL)</button>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <button class="btn-retro primary" data-resolve-infight="expel_a">${warnTargetId === inf.fighterAId ? 'CONFIRM EXPEL' : 'EXPEL'} ${nameA.split(' ')[0].toUpperCase()}</button>
                <button class="btn-retro primary" data-resolve-infight="expel_b">${warnTargetId === inf.fighterBId ? 'CONFIRM EXPEL' : 'EXPEL'} ${nameB.split(' ')[0].toUpperCase()}</button>
              </div>
            </div>
          </div>
        </div>
      `;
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
              <span style="font-size:12px;color:var(--gold)">${opt.progress}/${opt.target}</span>
            </div>
            <div style="font-weight:700;font-size:15px;color:#fff">${opt.title}</div>
            <div class="card-meta">${opt.description}</div>
            <div style="font-size:12px;color:var(--cyan)">REWARD: <strong style="color:var(--gold)">${opt.rewardLabel}</strong></div>
            <div style="font-size:12px;color:${isGood ? '#a7f3d0' : '#ffb8c0'}">${isGood ? `+${opt.faceDelta} FACE METER` : `+${opt.heelDelta} HEEL METER`}</div>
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

      let title = 'ROVING WRESTLER CLASH!';
      let titleColor = 'var(--crimson)';
      let pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) squares up against you!`;
      let buttonsHtml = `
        <button id="btn-enc-fight" class="btn-retro primary">FIGHT ${tpl.name.split(' ')[0].toUpperCase()} IN THE RING</button>
        <button id="btn-enc-walk" class="btn-retro">${hasSec ? 'SECURITY ESCAPE (FREE)' : 'FLEE (FREE)'}</button>
      `;

      if (alt.kind === 'fan_challenge') {
        title = 'STREET FAN CHALLENGE!';
        titleColor = '#fbbf24';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (Loudmouth Street Fan) laughs in your face:<br/><br/>"Pro wrestling is FAKE! Prove you're tough in a quick <strong>STREET FIGHT</strong> right here, or walk away humiliated!"<br/><span style="font-size:12px;color:var(--emerald)">WIN: +10 Bonus Popularity & Cash • LOSE: -12 Popularity Humiliation!</span>`;
        buttonsHtml = `
          <button id="btn-enc-area-fight" class="btn-retro primary">DEFEND WRESTLING (STREET FIGHT!)</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'jail_inmate') {
        const bail = alt.bailCost ?? 75;
        if (alt.isLockedStablemate) {
          const canPay = gameState.data.cash >= bail;
          title = 'LOCKED STABLEMATE (COUNTY JAIL)';
          titleColor = 'var(--crimson)';
          pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel}) rattles the cell bars:<br/><br/>"Boss, get me out of here! Pay <strong>$${bail} Bail</strong> cleanly — OR start a <strong>JAILBREAK RIOT</strong> against the guards to bust me out for <strong>$0 FREE</strong>!"<br/><span style="font-size:12px;color:#ff9f9f">RIOT RISK: Win = Free +15 Loyalty (+1 Wanted Heat) • Lose = +2 Wanted Heat & Lockdown!</span>`;
          buttonsHtml = `
            <button id="btn-enc-bail-ally" class="btn-retro gold" ${canPay ? '' : 'disabled'}>${canPay ? `PAY BAIL ($${bail} — SAFE)` : `NEED $${bail}`}</button>
            <button id="btn-enc-jailbreak-riot" class="btn-retro primary">TRIGGER JAILBREAK RIOT! ($0 FREE)</button>
            <button id="btn-enc-walk" class="btn-retro">LEAVE CELL</button>
          `;
        } else {
          const canBail = !rosterFull && gameState.data.cash >= bail;
          title = 'JAILED WRESTLER (COUNTY JAIL)';
          titleColor = 'var(--cyan)';
          pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel}) grabs the cell bars:<br/><br/>"Hey champ! Pay my <strong>$${bail}</strong> bail cleanly to recruit me with <strong>80 Loyalty</strong> — OR start a <strong>JAILBREAK RIOT</strong> to bust me out for <strong>$0 FREE</strong> (85 Loyalty)!"<br/><span style="font-size:12px;color:#ff9f9f">RIOT RISK: Win = Free Recruit (+1 Wanted Heat) • Lose = +2 Wanted Heat & Lockdown!</span>`;
          buttonsHtml = `
            <button id="btn-enc-bail-recruit" class="btn-retro gold" ${canBail ? '' : 'disabled'}>${rosterFull ? `STABLE FULL (${maxRoster}/${maxRoster})` : canBail ? `PAY BAIL & RECRUIT ($${bail})` : `NEED $${bail}`}</button>
            <button id="btn-enc-jailbreak-riot" class="btn-retro primary">JAILBREAK RIOT! ($0 FREE)</button>
            <button id="btn-enc-walk" class="btn-retro">LEAVE CELL</button>
          `;
        }
      } else if (alt.kind === 'area_challenge' && alt.areaMatchType) {
        const areaLabels: Record<NonNullable<RovingAltercation['areaMatchType']>, { title: string; btn: string; desc: string }> = {
          street_fight: {
            title: 'DOWNTOWN STREET FIGHT!',
            btn: 'START STREET FIGHT!',
            desc: `challenges you to a no-rules <strong>Street Fight</strong> on the asphalt!`,
          },
          cellblock_brawl: {
            title: 'CELLBLOCK BRAWL!',
            btn: 'START CELLBLOCK BRAWL!',
            desc: `blocks the prison yard and demands a brutal <strong>Cellblock Brawl</strong>!`,
          },
          vault_heist: {
            title: 'METRO BANK — VAULT HEIST BRAWL!',
            btn: 'START VAULT HEIST BRAWL ($260)!',
            desc: `challenges you on the marble bank floor to a high-stakes <strong>Vault Heist Brawl</strong>!`,
          },
          supermarket_brawl: {
            title: 'SUPERMARKET AISLE BRAWL!',
            btn: 'START SUPERMARKET BRAWL!',
            desc: `shoves a shopping cart at you! Fight a <strong>Supermarket Aisle Brawl</strong> for cash & free items!`,
          },
        };
        const info = areaLabels[alt.areaMatchType];
        title = info.title;
        titleColor = 'var(--gold)';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel}) ${info.desc}`;
        buttonsHtml = `
          <button id="btn-enc-area-fight" class="btn-retro primary">${info.btn}</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'offer_money' && !rosterFull) {
        const cost = alt.cashDemand ?? tpl.recruitCost;
        const canPay = gameState.data.cash >= cost;
        title = 'OFFER TO JOIN (CASH BONUS)';
        titleColor = 'var(--gold)';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) says:<br/><br/>"Pay me a <strong>$${cost}</strong> signing bonus and I'll join <strong>${gameState.data.stableName}</strong> right now!"`;
        buttonsHtml = `
          <button id="btn-enc-accept-money" class="btn-retro gold" ${canPay ? '' : 'disabled'}>${canPay ? `PAY $${cost} & RECRUIT` : `NEED $${cost}`}</button>
          <button id="btn-enc-fight" class="btn-retro primary">FIGHT THEM INSTEAD</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'offer_fight' && !rosterFull) {
        title = 'OFFER TO JOIN (IMPRESS IN THE RING)';
        titleColor = 'var(--cyan)';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) smirks:<br/><br/>"I only ride with real fighters! Beat me <strong>1-on-1 in the ring</strong> and I'll join your stable for <strong>FREE</strong>!"`;
        buttonsHtml = `
          <button id="btn-enc-impress-fight" class="btn-retro primary">ACCEPT PROVE-YOURSELF BOUT!</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'offer_item' && alt.itemDemand && !rosterFull) {
        const item = ITEMS[alt.itemDemand];
        const owned = gameState.data.inventory[alt.itemDemand];
        title = 'OFFER TO JOIN (WANTS AN ITEM)';
        titleColor = 'var(--emerald)';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) asks:<br/><br/>"I'm banged up from the road. Hand over 1 <strong>${item.name}</strong> (You own: ${owned}) and I'll sign with your stable for FREE!"`;
        buttonsHtml = `
          <button id="btn-enc-accept-item" class="btn-retro gold" ${owned > 0 ? '' : 'disabled'}>${owned > 0 ? `GIVE ${item.name.toUpperCase()} & RECRUIT` : `NO ${item.name.toUpperCase()} OWNED`}</button>
          <button id="btn-enc-fight" class="btn-retro primary">FIGHT THEM INSTEAD</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'offer_revenge' && !rosterFull) {
        title = 'OFFER TO JOIN (REVENGE PACT!)';
        titleColor = '#ff7675';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) whispers fiercely:<br/><br/>"<strong>${alt.revengeTargetWrestlerName}</strong> of <strong>${alt.revengeTargetStableName}</strong> cost me everything! Promise to beat them within <strong>3 matches</strong> and I'll join you right now — <span style="color:#ff8a93">break your promise and I'll BETRAY you!</span>"`;
        buttonsHtml = `
          <button id="btn-enc-accept-revenge" class="btn-retro gold">PROMISE REVENGE & RECRUIT</button>
          <button id="btn-enc-fight" class="btn-retro primary">FIGHT THEM INSTEAD</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      } else if (alt.kind === 'offer_promise' && alt.promiseOffer && !rosterFull) {
        const po = alt.promiseOffer;
        const typeLabels: Record<typeof po.type, string> = {
          protect_teammate: 'PROTECTION PROMISE',
          jail_escape: 'JAILBREAK PROMISE',
          recover_title: 'CHAMPIONSHIP PROMISE',
          win_match_type: 'STIPULATION PROMISE',
          revenge: 'REVENGE PACT',
        };
        title = `OFFER TO JOIN (${typeLabels[po.type]})`;
        titleColor = '#38d9ff';
        pitchHtml = `<strong style="color:var(--gold)">${tpl.name}</strong> (${tpl.archetype}, ${tpl.heightLabel} • ${affil}) lays down a binding condition:<br/><br/>"<strong>${po.reason}!</strong> ${po.criteriaText} Fulfill this within <strong>${po.matchesLeft} matches</strong> and I'm loyal for life — <span style="color:#ff8a93">${po.failureConsequence}</span>"`;
        buttonsHtml = `
          <button id="btn-enc-accept-promise" class="btn-retro gold">ACCEPT PROMISE & RECRUIT</button>
          <button id="btn-enc-fight" class="btn-retro primary">FIGHT THEM INSTEAD</button>
          <button id="btn-enc-walk" class="btn-retro">WALK AWAY</button>
        `;
      }

      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:600px;text-align:center">
            <h2 class="modal-title" style="color:${titleColor}">${title}</h2>
            <div style="margin:-4px 0 2px">${renderStyleBadgesHtml(tpl.styles)}</div>
            <div class="card-meta" style="font-size:15px;color:var(--text)">${pitchHtml}</div>
            <div class="jrpg-card" style="text-align:left">
              <div class="stat-row"><span>STATS</span><span>HP ${tpl.baseStats.maxHp} • STR ${tpl.baseStats.strike} • GRP ${tpl.baseStats.grapple}</span></div>
              <div class="stat-row"><span>FINISHER / SPOTTER</span><span style="color:var(--gold)">${tpl.moves[2]?.name ?? 'Suplex'} • ${tpl.spotterScore}/10</span></div>
            </div>
            <div style="font-size:12px;color:var(--muted)">Tip: To rob someone, knock them out directly in the overworld with Punch [J], Kick [K], or Weapon [L]!</div>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              ${buttonsHtml}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'double_cross' && gameState.data.pendingDoubleCrossId) {
      const tpl = WRESTLER_TEMPLATES[gameState.data.pendingDoubleCrossId] ?? ALL_WRESTLER_LIST[1];
      const reason = gameState.data.pendingBetrayalReason ?? 'Low loyalty boiled over!';
      return `
        <div class="modal-backdrop">
          <div class="jrpg-box modal-panel" style="max-width:560px;text-align:center">
            <h2 class="modal-title" style="color:var(--crimson)">BETRAYAL!! DOUBLE-CROSS!!</h2>
            <div class="card-meta" style="font-size:15px;color:var(--text)">
              <strong style="color:#ff8a93">${reason}</strong><br/><br/>
              <strong style="color:var(--gold)">${tpl.name}</strong> turned on ${gameState.data.stableName} and demands a Grudge Match!<br/><br/>
              <span style="color:#ff9f9f">WARNING: If you lose, ${tpl.name} will poach stablemates from your roster!</span>
            </div>
            <button id="btn-accept-double-cross" class="btn-retro primary">ACCEPT GRUDGE MATCH!</button>
          </div>
        </div>
      `;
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
                <div style="display:flex;justify-content:space-between;width:100%;font-size:13px">
                  <span style="color:var(--gold)">PUNCHES: <strong id="bag-count">${this.bagPunches} / ${this.bagTarget}</strong></span>
                  <span style="color:var(--cyan)">TIME: <strong id="bag-time">${this.bagTimeLeft.toFixed(1)}s</strong></span>
                </div>
                <div style="width:100%">
                  <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px">
                    <span>O2 METER (Pause briefly to breathe!)</span>
                    <span id="bag-o2-label">${Math.round(this.bagO2)}%</span>
                  </div>
                  <div class="bar-track" style="width:100%;height:14px">
                    <div id="bag-o2-bar" class="bar-fill o2-bar-fill" style="width:${this.bagO2}%"></div>
                  </div>
                </div>
                <img id="bag-img" src="assets/sprites/prop_heavy_bag.png" class="bag-visual" alt="Heavy Bag" />
                <div id="bag-feedback" style="font-size:12px;color:var(--gold)">${this.bagFeedback}</div>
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
                <div style="display:flex;justify-content:space-between;width:100%;max-width:380px;font-size:12px">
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
                <div id="sq-feedback" style="font-size:12px;color:var(--gold)">${this.squatFeedback}</div>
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
    const aliveRivals = snap.rivals.filter((r) => !r.ko && r.activeSlot >= 0);
    const activePlayers = snap.players.filter((p) => !p.ko && p.activeSlot >= 0);
    const noDq = isNoDqMatch(snap.match);
    const activePartner = activePlayer
      ? activePlayers.find((p) => !p.down && p.uid !== activePlayer.uid)
      : undefined;

    const unlockedTeam = snap.unlockedTeamMove ?? null;
    const canTeamMove = Boolean(
      activePlayer && unlockedTeam && activePlayer.sta >= unlockedTeam.move.staminaCost
    );

    const renderFighter = (u: BattleUISnapshot['players'][number]) => {
      const hpPct = Math.round((u.hp / u.maxHp) * 100);
      const staPct = Math.round((u.sta / u.maxSta) * 100);
      const state = u.ko ? 'OUT' : u.down ? 'DOWN' : u.climbing ? 'CLIMBING' : u.injury || u.neckInjury ? 'HURT' : '';
      return `
        <div class="fighter ${u.uid === snap.activeUnitUid ? 'active-turn' : ''} ${u.ko ? 'ko' : ''}">
          <div class="fighter-name"><span>${u.name.split(' ')[0]}</span>${state ? `<b>${state}</b>` : ''}</div>
          <div class="bar-track fighter-hp" role="img" aria-label="Health ${u.hp} of ${u.maxHp}"><div class="bar-fill bar-hp ${hpPct < 30 ? 'low' : ''}" style="width:${hpPct}%"></div></div>
          <div class="bar-track fighter-sta" role="img" aria-label="Stamina ${u.sta} of ${u.maxSta}"><div class="bar-fill bar-sta" style="width:${staPct}%"></div></div>
        </div>
      `;
    };
    // Beaten wrestlers stay listed so the bars never change height during a match
    const listedRivals = snap.match.isGauntlet
      ? snap.rivals.filter((r) => r.activeSlot >= 0).slice(0, 3)
      : snap.rivals;

    const topHtml = `
      <div class="battle-top">
        <div class="fighter-side">${snap.players.map(renderFighter).join('')}</div>
        <div class="battle-info">
          <span>${snap.match.isGauntlet ? `OUT ${snap.gauntletEliminations}/${snap.gauntletTotal}` : `ROUND ${snap.roundNumber}`}</span>
          <div class="bar-track" role="img" aria-label="Crowd hype ${snap.crowdHype}%"><div class="bar-fill bar-hype" style="width:${snap.crowdHype}%"></div></div>
          <small>${snap.areaMechanicStatus ?? 'CROWD'}</small>
          <button id="btn-battle-mute" class="btn-retro" aria-label="${sound.isMuted() ? 'Turn sound on' : 'Turn sound off'}">${sound.isMuted() ? '🔇' : '🔊'}</button>
        </div>
        <div class="fighter-side rivals">${listedRivals.map(renderFighter).join('')}</div>
      </div>
    `;

    // Before the bell: say how this match is won
    const introHtml =
      snap.phase === 'intro'
        ? `
        <div id="battle-win-card" class="jrpg-box timing-overlay" style="cursor:pointer">
          <div class="timing-title">${snap.match.name.toUpperCase()}</div>
          <div style="color:var(--cyan);font-weight:700">${snap.match.formatLabel} • ${getFinishRuleLabel(snap.match)}</div>
          <div style="font-size:15px;color:#fff;line-height:1.35">${describeWinCondition(snap.match)}</div>
          <button id="btn-ring-bell" class="btn-retro primary">RING THE BELL</button>
        </div>
      `
        : '';

    // Command panel (Includes PIN/THROW OUT, CHEAT, DOUBLE TEAM, TEAM MOVE, and STEEL CAGE!)
    let cmdHtml = `<div class="battle-log" aria-live="polite">${snap.logText}</div>`;
    if (snap.phase === 'timing' && snap.timing) {
      const t = snap.timing;
      cmdHtml = `
        <div id="battle-timing-box" class="timing-panel">
          <div class="timing-title" style="${t.isCheat ? 'color:#ff8a93' : ''}">${t.moveName.toUpperCase()}!${t.isCheat ? ' <small>MISS = DISQUALIFIED</small>' : ''}</div>
          <div class="timing-track">
            <div class="timing-good" style="left:${t.goodStart * 100}%;width:${(t.goodEnd - t.goodStart) * 100}%"></div>
            <div class="timing-perfect" style="left:${t.perfStart * 100}%;width:${(t.perfEnd - t.perfStart) * 100}%"></div>
            <div id="battle-timing-cursor" class="timing-cursor" style="left:${t.pos * 100}%"></div>
          </div>
          <button id="btn-timing-hit" class="btn-retro primary">TAP IN THE GOLD!</button>
        </div>
      `;
    }
    if (snap.phase === 'player_menu' && activePlayer) {
      const tauntLocked = activePlayer.injury === 'bruised_ribs';
      const tauntHtml = `<button class="cmd-btn" data-cmd="taunt" ${tauntLocked ? 'disabled' : ''}>
              <span>TAUNT</span><span class="cmd-sub">${tauntLocked ? 'INJURED!' : 'Stamina and power up'}</span>
            </button>`;
      if (this.battleSubMenu === 'root') {
        const strikeLocked = activePlayer.injury === 'sprained_wrist';
        const rivalDown = aliveRivals.some((r) => r.down);
        const displacesTaunt = Boolean(snap.match.isSteelCage || snap.match.areaMatchType);
        const special = snap.match.isSteelCage
          ? `<button class="cmd-btn" data-cmd="cage_moves" style="border-color:#cbd5e8">
              <span>${activePlayer.climbing ? 'KEEP CLIMBING' : 'CAGE'}</span><span class="cmd-sub">Climb out to win</span>
            </button>`
          : displacesTaunt
          ? `
            ${
              snap.match.areaMatchType
                ? `<button class="cmd-btn" data-cmd="area_move" style="border-color:var(--gold)" ${activePlayer.sta >= 22 ? '' : 'disabled'}>
                    <span style="color:var(--gold)">★ ${
                      snap.match.areaMatchType === 'street_fight'
                        ? 'TRASH CAN SMASH'
                        : snap.match.areaMatchType === 'cellblock_brawl'
                        ? 'CELL BAR SLAM'
                        : snap.match.areaMatchType === 'vault_heist'
                        ? 'GOLD BAR SMASH'
                        : 'SHOPPING CART CRASH'
                    }</span>
                    <span class="cmd-sub">22 STA</span>
                  </button>`
                : ''
            }
`
          : `<button class="cmd-btn" data-cmd="launch" style="border-color:var(--cyan)">
              <span>RUN / FLY</span><span class="cmd-sub">Ropes and top rope</span>
            </button>`;
        cmdHtml = `
          <div class="cmd-head">
            <span>${activePlayer.name.split(' ')[0].toUpperCase()}: YOUR MOVE</span>
            ${aliveRivals.length === 1 && !activePlayer.injury ? styleHint(activePlayer, aliveRivals[0]) : ''}
            ${activePlayer.injury ? `<span class="badge-danger">${getInjuryLabel(activePlayer.injury)}</span>` : ''}
          </div>
          <div class="cmd-grid">
            <button class="cmd-btn" data-cmd="strike" ${strikeLocked ? 'disabled' : ''}>
              <span>STRIKE</span><span class="cmd-sub">${strikeLocked ? 'INJURED!' : 'Free, gains stamina'}</span>
            </button>
            <button class="cmd-btn" data-cmd="grapple">
              <span>GRAPPLE</span><span class="cmd-sub">Slams and holds</span>
            </button>
            ${
              snap.match.isGauntlet
                ? `<button class="cmd-btn ${rivalDown ? 'hot' : ''}" data-cmd="throw_out">
                    <span>THROW OUT</span><span class="cmd-sub">${rivalDown ? "He's down! Do it!" : 'Best when he is down'}</span>
                  </button>`
                : `<button class="cmd-btn ${rivalDown ? 'hot' : ''}" data-cmd="pin">
                    <span>PIN</span><span class="cmd-sub">${rivalDown ? "He's down! Cover him!" : 'Best when he is down'}</span>
                  </button>`
            }
            <button class="cmd-btn" data-cmd="guard">
              <span>GUARD</span><span class="cmd-sub">Half damage, rest</span>
            </button>
            ${special}
            <button class="cmd-btn" data-cmd="more" ${canTeamMove ? 'style="border-color:var(--emerald)"' : ''}>
              <span>MORE</span><span class="cmd-sub">${canTeamMove ? 'Team move ready!' : activePartner ? 'Team, items, cheat' : 'Items, cheat'}</span>
            </button>
          </div>
        `;
      } else if (this.battleSubMenu === 'more') {
        const rbLv = gameState.data.ruleBreakerLevel;
        cmdHtml = `
          <div class="cmd-head">
            <span>MORE MOVES</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            ${
              canTeamMove && unlockedTeam
                ? `<button class="cmd-btn" data-cmd="team_move" style="border-color:var(--emerald)">
                    <span style="color:var(--emerald)">★ ${unlockedTeam.move.name.toUpperCase()}</span>
                    <span class="cmd-sub">${unlockedTeam.move.staminaCost} STA • With ${unlockedTeam.partnerName.split(' ')[0]}</span>
                  </button>`
                : ''
            }
            ${
              activePartner
                ? `<button class="cmd-btn" data-do-double="${activePartner.uid}" style="border-color:var(--cyan)" ${activePlayer.sta >= 26 ? '' : 'disabled'}>
                    <span style="color:var(--cyan)">DOUBLE TEAM</span>
                    <span class="cmd-sub">26 STA • With ${activePartner.name.split(' ')[0]}</span>
                  </button>`
                : ''
            }
            ${tauntHtml}
            <button class="cmd-btn" data-cmd="item">
              <span>ITEMS</span><span class="cmd-sub">Heal / Physio Kit</span>
            </button>
            ${
              gameState.data.weapons.length > 0
                ? (() => {
                    const isLegal = Boolean(
                      snap.match.isHardcore || snap.match.areaMatchType || snap.match.isSteelCage
                    );
                    return `<button class="cmd-btn" data-cmd="weapon_menu" style="border-color:${isLegal ? '#f97316' : 'var(--crimson)'}">
                      <span style="color:${isLegal ? '#fdba74' : '#ff8a93'}">WEAPON (${gameState.data.weapons.length})</span>
                      <span class="cmd-sub">${isLegal ? 'Legal here' : 'Illegal! Risk DQ'}</span>
                    </button>`;
                  })()
                : ''
            }
            <button class="cmd-btn" data-cmd="cheat_moves" style="border-color:var(--crimson)">
              <span style="color:#ff8a93">CHEAT (LV ${rbLv})</span>
              <span class="cmd-sub">${noDq ? 'No DQ here' : 'Risk DQ'}, -6 POP</span>
            </button>
            ${
              this.getBattleScene()?.canFleeMatch()
                ? `<button class="cmd-btn" data-cmd="flee" style="border-color:var(--cyan)">
                    <span style="color:var(--cyan)">FLEE CLASH</span>
                    <span class="cmd-sub">0 STA • Escape back to overworld safely</span>
                  </button>`
                : ''
            }
          </div>
        `;
      } else if (this.battleSubMenu === 'weapon_menu') {
        const isLegal = Boolean(
          snap.match.isHardcore || snap.match.areaMatchType || snap.match.isSteelCage
        );
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:${isLegal ? '#fdba74' : 'var(--crimson)'};font-weight:700">
              CHOOSE WEAPON (${isLegal ? 'NO-DQ LEGAL' : 'RISK DQ!'})
            </span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            ${gameState.data.weapons
              .map((w) => {
                const def = WEAPON_CATALOG[w.weaponId];
                if (!def) return '';
                return `<button class="cmd-btn" data-pick-weapon="${w.uid}" style="border-color:${def.accentHex}">
                  <span>${def.name} (${w.durability}/${w.maxDurability} uses)</span>
                  <span class="cmd-sub">BRU ${def.brutality} • SHK ${def.shockValue}</span>
                </button>`;
              })
              .join('')}
          </div>
        `;
      } else if (this.battleSubMenu === 'cheat_moves') {
        const rbLv = gameState.data.ruleBreakerLevel;
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:var(--crimson);font-weight:700">DIRTY TACTICS (RULE BREAKER LV ${rbLv})</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            <button class="cmd-btn" data-pick-cheat="cheat_strike" style="border-color:var(--crimson)">
              <span>LOW BLOW / OBJECT</span>
              <span class="cmd-sub">0 STA • Heavy DMG, -28 Rival STA, -6 POP${noDq ? '' : ', Risk DQ!'}</span>
            </button>
            ${
              !snap.match.isGauntlet
                ? `<button class="cmd-btn" data-pick-cheat="cheat_pin" style="border-color:var(--crimson)" ${activePlayer.sta >= 8 ? '' : 'disabled'}>
                    <span>FEET ON ROPES PIN</span>
                    <span class="cmd-sub">8 STA • Huge Pin Odds, -6 POP${noDq ? '' : ', Risk DQ!'}</span>
                  </button>`
                : ''
            }
          </div>
        `;
      } else if (this.battleSubMenu === 'cage_moves') {
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:#cbd5e8;font-weight:700">STEEL CAGE MOVES</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            <button class="cmd-btn" data-climb-cage style="grid-column:1/-1;border-color:var(--gold)" ${activePlayer.sta >= 14 ? '' : 'disabled'}>
              <span style="color:var(--gold)">${activePlayer.climbing ? 'GO OVER THE TOP!' : 'CLIMB THE CAGE'}</span>
              <span class="cmd-sub">14 STA • ${activePlayer.climbing ? 'Escape and win!' : 'Two climbs to escape'}</span>
            </button>
            <button class="cmd-btn" data-pick-cage="cage_slam" ${activePlayer.sta >= 24 ? '' : 'disabled'}>
              <span>STEEL CAGE SLAM</span>
              <span class="cmd-sub">24 STA • Heavy Grit & Injury Risk</span>
            </button>
            <button class="cmd-btn" data-pick-cage="cage_dive" ${activePlayer.sta >= 34 ? '' : 'disabled'}>
              <span>CAGE TOP DIVE</span>
              <span class="cmd-sub">34 STA • Massive DMG & High Recoil</span>
            </button>
          </div>
        `;
      } else if (this.battleSubMenu === 'launch') {
        const launches = activePlayer.moves.filter((m) => m.launch);
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:var(--cyan);font-weight:700">RUN THE ROPES OR FLY</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            ${launches
              .map(
                (m) => `<button class="cmd-btn" data-pick-grapple="${m.id}" ${activePlayer.sta >= m.staminaCost ? '' : 'disabled'}>
                  <span>${m.name}</span>
                  <span class="cmd-sub">${m.staminaCost} STA • ${m.launch === 'top_rope' ? 'Top rope: huge, risky' : 'Off the ropes: fast'}</span>
                </button>`
              )
              .join('')}
          </div>
          <div class="cmd-note">A fresh rival can dodge. Wear him down first.</div>
        `;
      } else if (this.battleSubMenu === 'grapple') {
        const grapples = activePlayer.moves.filter((m) => m.kind === 'grapple');
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:var(--gold);font-weight:700">CHOOSE GRAPPLE HOLD</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            ${grapples
              .map((m, idx) => {
                const locked =
                  (idx === 0 && activePlayer.injury === 'tweaked_back') ||
                  (idx === 1 && activePlayer.injury === 'sore_shoulder');
                const ok = !locked && activePlayer.sta >= m.staminaCost;
                return `<button class="cmd-btn" data-pick-grapple="${m.id}" ${ok ? '' : 'disabled'}>
                  <span>${m.name}</span>
                  <span class="cmd-sub">${locked ? 'INJURED!' : `${m.staminaCost} STA • ${m.submission && !snap.match.isGauntlet ? 'Can make him tap!' : 'Timed'}`}</span>
                </button>`;
              })
              .join('')}
          </div>
        `;
      } else if (
        this.battleSubMenu === 'target_strike' ||
        this.battleSubMenu === 'target_grapple' ||
        this.battleSubMenu === 'target_pin' ||
        this.battleSubMenu === 'target_throw' ||
        this.battleSubMenu === 'target_team' ||
        this.battleSubMenu === 'target_double_team' ||
        this.battleSubMenu === 'target_weapon' ||
        this.battleSubMenu === 'target_area' ||
        this.battleSubMenu === 'target_cheat'
      ) {
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:var(--gold);font-weight:700">SELECT TARGET</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            ${aliveRivals
              .map(
                (r) => `<button class="cmd-btn" data-pick-target="${r.uid}">
                  <span>${r.name}</span>
                  <span class="cmd-sub">${r.down ? 'DOWN!' : `HP ${r.hp}/${r.maxHp}`} ${styleHint(activePlayer, r)}</span>
                </button>`
              )
              .join('')}
          </div>
        `;
      } else if (this.battleSubMenu === 'item') {
        const inv = gameState.data.inventory;
        const hasDownAlly = snap.players.some((p) => p.down && !p.ko);
        const hasInjury = Boolean(activePlayer.injury || activePlayer.neckInjury);
        cmdHtml = `
          <div class="cmd-head">
            <span style="color:var(--gold);font-weight:700">USE ITEM</span>
            <button class="btn-retro cmd-back" data-cmd="back">BACK</button>
          </div>
          <div class="cmd-grid">
            <button class="cmd-btn" data-use-item="protein_shake" ${inv.protein_shake > 0 ? '' : 'disabled'}>
              <span>Protein Shake (x${inv.protein_shake})</span><span class="cmd-sub">+85 HP</span>
            </button>
            <button class="cmd-btn" data-use-item="electrolyte" ${inv.electrolyte > 0 ? '' : 'disabled'}>
              <span>Electro-Bolt (x${inv.electrolyte})</span><span class="cmd-sub">+55 STA</span>
            </button>
            <button class="cmd-btn" data-use-item="neck_brace" ${inv.neck_brace > 0 && hasInjury ? '' : 'disabled'}>
              <span>Physio Kit (x${inv.neck_brace})</span><span class="cmd-sub">Cure Injury</span>
            </button>
            <button class="cmd-btn" data-use-item="smelling_salts" ${inv.smelling_salts > 0 && hasDownAlly ? '' : 'disabled'}>
              <span>Smelling Salts (x${inv.smelling_salts})</span><span class="cmd-sub">Get downed ally up</span>
            </button>
          </div>
        `;
      }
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
            ${r.finishText ? `<div style="font-size:15px;color:var(--cyan);font-weight:700">${r.finishText}</div>` : ''}
            ${r.victory && r.isDQ && snap.match.titleTier ? `<div style="font-size:14px;color:var(--gold)">Titles do not change hands on a disqualification.</div>` : ''}
            <div class="card-meta" style="font-size:15px;color:var(--text)">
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
              moment
                ? `<div class="jrpg-card active-card" style="width:100%;border-color:${moment.kind === 'celebration' ? 'var(--emerald)' : 'var(--crimson)'}">
                    <div style="color:${moment.kind === 'celebration' ? 'var(--emerald)' : '#ff8a93'};font-weight:700;font-size:14px">
                      ${moment.kind === 'celebration' ? '★ POST-MATCH CELEBRATION: ' : '☠ POST-MATCH HUMILIATION: '}${moment.title}
                    </div>
                    <div style="font-size:12px;color:var(--text);margin-top:2px">${moment.description}</div>
                    <div style="font-size:11px;color:var(--gold);margin-top:2px">
                      ${moment.moralityDelta >= 0 ? `+${moment.moralityDelta} FACE` : `+${Math.abs(moment.moralityDelta)} HEEL`} • ${moment.popDelta >= 0 ? `+${moment.popDelta}` : moment.popDelta} POP
                    </div>
                  </div>`
                : ''
            }
            ${
              pop
                ? `<div class="jrpg-card active-card" style="width:100%">
                    <div style="color:var(--gold);font-weight:700">${pop.ratingLabel} (+${pop.popularityGain} POPULARITY)</div>
                    <div style="font-size:13px;color:var(--muted)">Action Ratio: ${pop.turnToMoveRatio} moves/turn • Decisiveness: ${pop.decisivenessScore}%</div>
                    ${pop.managerNote ? `<div style="font-size:13px;color:var(--cyan)">${pop.managerNote}</div>` : ''}
                    ${pop.ruleBreakerPenaltyPct ? `<div style="font-size:13px;color:#ff8a93">Rule Breaker Penalty: -${pop.ruleBreakerPenaltyPct}% Match Payout</div>` : ''}
                    ${pop.unlockedTitleShots.length > 0 ? `<div style="color:var(--emerald);font-weight:700">UNLOCKED TITLE SHOT: ${pop.unlockedTitleShots.map((t) => t.toUpperCase()).join(', ')}!</div>` : ''}
                  </div>`
                : ''
            }
            ${
              r.levelUps.length > 0
                ? `<div class="jrpg-card active-card" style="width:100%;color:var(--emerald)">${r.levelUps.join('<br/>')}</div>`
                : ''
            }
            <button id="btn-return-dojo" class="btn-retro primary">RETURN TO DOJO</button>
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

    const firstCmd = this.root.querySelector<HTMLButtonElement>('.cmd-btn:not(:disabled)');
    firstCmd?.classList.add('selected');

    document.getElementById('btn-battle-mute')?.addEventListener('click', () => {
      sound.toggleMute();
      this.renderBattleUI();
    });

    document.getElementById('battle-win-card')?.addEventListener('click', () => {
      this.getBattleScene()?.ringBell();
    });

    document.getElementById('btn-timing-hit')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.getBattleScene()?.confirmTimingPress();
    });
    document.getElementById('battle-timing-box')?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).id !== 'btn-timing-hit') {
        e.preventDefault();
        this.getBattleScene()?.confirmTimingPress();
      }
    });

    document.getElementById('btn-return-dojo')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.getBattleScene()?.returnToDojo();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.cmd!;
        sound.playSfx('sfx_menu_confirm');
        if (cmd === 'back') {
          this.battleSubMenu = 'root';
          this.renderBattleUI();
        } else if (cmd === 'strike') {
          if (aliveRivals.length === 1) {
            this.getBattleScene()?.handlePlayerStrike(aliveRivals[0].uid);
          } else {
            this.battleSubMenu = 'target_strike';
            this.renderBattleUI();
          }
        } else if (cmd === 'launch') {
          this.battleSubMenu = 'launch';
          this.renderBattleUI();
        } else if (cmd === 'grapple') {
          this.battleSubMenu = 'grapple';
          this.renderBattleUI();
        } else if (cmd === 'weapon_menu') {
          this.battleSubMenu = 'weapon_menu';
          this.renderBattleUI();
        } else if (cmd === 'area_move') {
          if (aliveRivals.length === 1) {
            this.getBattleScene()?.handlePlayerAreaMove(aliveRivals[0].uid);
          } else {
            this.battleSubMenu = 'target_area';
            this.renderBattleUI();
          }
        } else if (cmd === 'cage_moves') {
          this.battleSubMenu = 'cage_moves';
          this.renderBattleUI();
        } else if (cmd === 'more') {
          this.battleSubMenu = 'more';
          this.renderBattleUI();
        } else if (cmd === 'cheat_moves') {
          this.battleSubMenu = 'cheat_moves';
          this.renderBattleUI();
        } else if (cmd === 'pin') {
          if (aliveRivals.length === 1) {
            this.getBattleScene()?.handlePlayerPin(aliveRivals[0].uid);
          } else {
            this.battleSubMenu = 'target_pin';
            this.renderBattleUI();
          }
        } else if (cmd === 'throw_out') {
          if (aliveRivals.length === 1) {
            this.getBattleScene()?.handlePlayerThrowOut(aliveRivals[0].uid);
          } else {
            this.battleSubMenu = 'target_throw';
            this.renderBattleUI();
          }
        } else if (cmd === 'team_move') {
          if (aliveRivals.length === 1) {
            this.getBattleScene()?.handlePlayerTeamMove(aliveRivals[0].uid);
          } else {
            this.battleSubMenu = 'target_team';
            this.renderBattleUI();
          }
        } else if (cmd === 'guard') {
          this.getBattleScene()?.handlePlayerGuard();
        } else if (cmd === 'taunt') {
          this.getBattleScene()?.handlePlayerTaunt();
        } else if (cmd === 'flee') {
          this.getBattleScene()?.handlePlayerFlee();
        } else if (cmd === 'item') {
          this.battleSubMenu = 'item';
          this.renderBattleUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wUid = btn.dataset.pickWeapon!;
        sound.playSfx('sfx_menu_confirm');
        if (aliveRivals.length === 1) {
          this.getBattleScene()?.handlePlayerWeapon(wUid, aliveRivals[0].uid);
        } else {
          this.pendingWeaponUid = wUid;
          this.battleSubMenu = 'target_weapon';
          this.renderBattleUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-do-double]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const partUid = btn.dataset.doDouble!;
        sound.playSfx('sfx_menu_confirm');
        if (aliveRivals.length === 1) {
          this.getBattleScene()?.handlePlayerDoubleTeam(partUid, aliveRivals[0].uid);
        } else {
          this.pendingPartnerUid = partUid;
          this.battleSubMenu = 'target_double_team';
          this.renderBattleUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-cheat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.pickCheat as 'cheat_strike' | 'cheat_pin';
        sound.playSfx('sfx_menu_confirm');
        if (aliveRivals.length === 1) {
          this.getBattleScene()?.handlePlayerCheat(kind, aliveRivals[0].uid);
        } else {
          this.pendingCheatKind = kind;
          this.battleSubMenu = 'target_cheat';
          this.renderBattleUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-grapple]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const moveId = btn.dataset.pickGrapple!;
        sound.playSfx('sfx_menu_confirm');
        if (aliveRivals.length === 1) {
          this.getBattleScene()?.handlePlayerGrapple(moveId, aliveRivals[0].uid);
        } else {
          this.pendingMoveId = moveId;
          this.battleSubMenu = 'target_grapple';
          this.renderBattleUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tgtUid = btn.dataset.pickTarget!;
        sound.playSfx('sfx_menu_confirm');
        if (this.battleSubMenu === 'target_strike') {
          this.getBattleScene()?.handlePlayerStrike(tgtUid);
        } else if (this.battleSubMenu === 'target_grapple' && this.pendingMoveId) {
          this.getBattleScene()?.handlePlayerGrapple(this.pendingMoveId, tgtUid);
        } else if (this.battleSubMenu === 'target_weapon' && this.pendingWeaponUid) {
          this.getBattleScene()?.handlePlayerWeapon(this.pendingWeaponUid, tgtUid);
        } else if (this.battleSubMenu === 'target_pin') {
          this.getBattleScene()?.handlePlayerPin(tgtUid);
        } else if (this.battleSubMenu === 'target_throw') {
          this.getBattleScene()?.handlePlayerThrowOut(tgtUid);
        } else if (this.battleSubMenu === 'target_team') {
          this.getBattleScene()?.handlePlayerTeamMove(tgtUid);
        } else if (this.battleSubMenu === 'target_double_team' && this.pendingPartnerUid) {
          this.getBattleScene()?.handlePlayerDoubleTeam(this.pendingPartnerUid, tgtUid);
        } else if (this.battleSubMenu === 'target_area') {
          this.getBattleScene()?.handlePlayerAreaMove(tgtUid);
        } else if (this.battleSubMenu === 'target_cheat' && this.pendingCheatKind) {
          this.getBattleScene()?.handlePlayerCheat(this.pendingCheatKind, tgtUid);
        }
      });
    });

    document.querySelector<HTMLButtonElement>('[data-climb-cage]')?.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      this.getBattleScene()?.handlePlayerClimb();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-pick-cage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.pickCage as 'cage_slam' | 'cage_dive';
        sound.playSfx('sfx_menu_confirm');
        if (aliveRivals.length >= 1) {
          this.getBattleScene()?.handlePlayerCageMove(kind, aliveRivals[0].uid);
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-use-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.dataset.useItem as keyof InventoryState;
        this.getBattleScene()?.handlePlayerItem(itemId);
      });
    });
  }
}
