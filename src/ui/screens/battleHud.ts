// The overlay during a match: health bars, the command menu, the bell card and the result.
import { NO_GROUND_ROOM } from '../../scenes/battle/groundedSpaceLabels';
import { describeWinCondition, getFinishRuleLabel, isBrawl } from '../../systems/matchRules';
import { getStyleEffectiveness } from '../../data/styles';
import { styleMultiplier } from '../../systems/damage';
import { gameState } from '../../systems/gameState';
import { gymConditioningReceipt } from './gymBenefits';
import { practiceCoachLine, practiceMenuDialogue, practiceResultPanel } from './practiceHud';
import { openingActions } from './openingActions';
import { openingInitiative } from './openingInitiative';
import { postBellReceipt } from './postBellReceipt';
import { HANDSHAKE_FACE } from '../../systems/state/postMatch';
import { fitText } from '../fitText';
import { getInjuryLabel, type BattleUISnapshot, CombatUnit } from '../../scenes/BattleScene';
import { sound } from '../../systems/audio';
import { audioToggleUi } from '../../systems/audioPolicy';
import type { UIManager } from '../UIManager';

// Move names can come from a file chosen by the player. Put them in the HUD as text.
const hudText = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** What the two styles do to your damage. The styles themselves are named under each man's health. */
function styleHint(attacker: { styles: CombatUnit['styles'] }, target: { styles: CombatUnit['styles'] }): string {
  const chart = getStyleEffectiveness(attacker.styles, target.styles).multiplier;
  // the menu is yours, and your resisted blows are raised for a rookie
  const level = gameState.getAverageLevel();
  const multiplier =
    chart > 0 ? Number(styleMultiplier(chart, { rival: false, plainStrike: false, level }).toFixed(2)) : 0;
  if (multiplier === 1) return '';
  const strong = multiplier > 1;
  const words = strong
    ? `Your style beats his: x${multiplier} damage`
    : multiplier === 0
      ? 'Your style barely hurts him'
      : `Your style is weak on him: x${multiplier} damage`;
  return `<span class="style-hint" style="color:${strong ? '#5cf08b' : '#ffa07a'}">${words}</span>`;
}

/** All this screen may touch of the UI manager. */
export type BattleHudUI = Pick<
  UIManager,
  | 'battleSnap'
  | 'battleTargetUid'
  | 'game'
  | 'getBattleScene'
  | 'lastBattleLayoutKey'
  | 'menuFits'
  | 'menuPage'
  | 'menuTurnKey'
  | 'root'
>;

export function renderBattleUI(ui: BattleHudUI): void {
  const snap = ui.battleSnap;
  if (!snap) return;

  const activePlayer = snap.players.find((u) => u.uid === snap.activeUnitUid);
  const aliveRivals = snap.rivals.filter((r) => !r.ko && r.activeSlot >= 0 && !r.onApron);
  const target =
    aliveRivals.find((r) => r.uid === ui.battleTargetUid) ?? aliveRivals.find((r) => r.down) ?? aliveRivals[0];
  const targetUid = target?.uid;
  const renderFighter = (u: BattleUISnapshot['players'][number]) => {
    const hpPct = Math.round((u.hp / u.maxHp) * 100);
    const staPct = Math.round((u.sta / u.maxSta) * 100);
    const state = u.ko
      ? 'OUT'
      : u.down
        ? 'BEATEN'
        : u.onApron
          ? 'APRON'
          : u.climbing
            ? 'CLIMBING'
            : u.held
              ? 'HELD'
              : u.stance === 'down'
                ? 'DOWN'
                : u.stance === 'back'
                  ? 'TURNED'
                  : u.stance === 'top'
                    ? 'UP TOP'
                    : u.injury || u.neckInjury
                      ? 'HURT'
                      : '';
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
        <div class="fighter-style">${snap.match.practice && u.team === 'rival' ? 'Coach · ' + u.styles[0] : u.styles[0]}</div>
      </div>
    `;
  };
  // With partners on the apron, only the men in the ring get full bars, listed first so nothing jumps about
  const teams = [...snap.players, ...snap.rivals].some((u) => u.onApron);
  function slim(u: BattleUISnapshot['players'][number]): boolean {
    return teams && (u.onApron || u.ko);
  }
  const ringFirst = (side: BattleUISnapshot['players']) =>
    teams ? [...side].sort((a, b) => Number(slim(a)) - Number(slim(b))) : side;
  // Beaten wrestlers stay listed so the bars never change height during a match
  const listedRivals = snap.match.isGauntlet ? snap.rivals.filter((r) => r.activeSlot >= 0).slice(0, 3) : snap.rivals;

  const audio = audioToggleUi(sound.isMuted());
  const topHtml = `
    <div class="battle-top">
      <div class="fighter-side">${ringFirst(snap.players).map(renderFighter).join('')}</div>
      <div class="battle-info">
        ${snap.match.isGauntlet ? `<span>OUT ${snap.gauntletEliminations}/${snap.gauntletTotal}</span>` : ''}
        ${isBrawl(snap.match) ? '' : `<div class="bar-track" role="img" aria-label="Crowd hype ${snap.crowdHype}%"><div class="bar-fill bar-hype" style="width:${snap.crowdHype}%"></div></div>`}
        <small>${snap.areaMechanicStatus ?? (isBrawl(snap.match) ? '' : 'CROWD')}</small>
        <button id="btn-battle-mute" class="btn-retro" aria-label="${audio.label}" ${audio.disabled ? 'disabled' : ''}>${audio.icon}</button>
      </div>
      <div class="fighter-side rivals">${ringFirst(listedRivals).map(renderFighter).join('')}</div>
    </div>
  `;

  const oneOnOne =
    snap.players.length === 1 && snap.rivals.length === 1 && !isBrawl(snap.match) && !snap.match.isGauntlet;
  const practice = snap.practice;
  const practiceMode = Boolean(snap.match.practice);
  const initiative = oneOnOne && !practiceMode ? openingInitiative(snap.players[0], snap.rivals[0]) : undefined;
  const conditioning = oneOnOne && !practiceMode ? gymConditioningReceipt(gameState.data, snap.players[0]) : undefined;
  // One fixed command panel owns the opening decisions and in-bout status.
  // No card can appear over the ring or move its reserved HUD boundary.
  const beforeBell = oneOnOne && Boolean(gameState.data.gym) && !practiceMode;
  const intro = beforeBell && snap.phase === 'intro';
  if (intro && ui.menuTurnKey !== 'opening:' + snap.match.id) {
    ui.menuTurnKey = 'opening:' + snap.match.id;
    ui.menuPage = 0;
  }
  const opening = openingActions(
    intro ? (ui.getBattleScene()?.openingAttackChoices?.() ?? []) : [],
    ui.menuPage,
    beforeBell,
    hudText
  );
  if (intro) ui.menuPage = opening.index;
  const openingPanel = snap.graphicsInterrupted
    ? `<div class="battle-log" role="status"><div class="win-card-title">3D GRAPHICS PAUSED</div>
        <p>Waiting for the browser to restore graphics. The match is paused so moves are never skipped. If graphics do not recover, return to the gym and reload.</p></div>
        <div class="cmd-grid battle-phase-actions"><button id="btn-cancel-booking" class="cmd-btn"><span>BACK TO GYM</span></button></div>`
    : snap.loadingFighters
      ? `<div class="battle-log" role="status"><div class="win-card-title">PREPARING THE FIGHTERS</div>
        <p>Loading the actual 3D models and match poses.</p></div>
        <div class="cmd-grid battle-phase-actions"><button id="btn-cancel-booking" class="cmd-btn"><span>BACK TO GYM</span></button></div>`
      : snap.phase === 'animating' && snap.matchStarting
        ? `<div class="battle-log" id="match-start-cue" role="status"><div class="finish-title">${practiceMode ? 'PRACTICE START!' : 'MATCH START!'}</div></div>`
        : snap.phase === 'intro'
          ? `
      <div class="cmd-head"><span>${snap.match.name.toUpperCase()}</span><span>${practiceMode ? 'Coach challenge' : snap.match.formatLabel + ' • ' + getFinishRuleLabel(snap.match)}</span></div>
      <div id="battle-win-card" class="battle-intro-copy" tabindex="0" aria-label="Match details">
        <div>${practiceMode ? 'Complete the coach objectives. No career win, loss, cash or injury.' : describeWinCondition(snap.match)}</div>
        ${practice ? practiceCoachLine(practice, undefined, snap.rivals[0]?.appearance.model) : ''}
        ${snap.actionNotice ? `<div class="cmd-notice" role="status">${hudText(snap.actionNotice)}</div>` : ''}
        ${initiative ? `<div class="opening-initiative"><div>${hudText(initiative.speeds)}</div><small>${hudText(initiative.reason)}</small></div>` : ''}
        ${conditioning ? `<div class="conditioning-receipt" role="status">${hudText(conditioning)}</div>` : ''}
        ${beforeBell ? (opening.index ? '<div>One illegal opening attack. The referee may disqualify you, even if you miss.</div>' : `<div>Shake hands for +${HANDSHAKE_FACE} Face when the match finishes. Wave off or ring the bell without a conduct change.</div>`) : ''}
      </div>
      <div class="cmd-grid battle-phase-actions">
        ${practiceMode ? '<button id="btn-exit-practice" class="cmd-btn"><span>Back to Gym</span><span class="cmd-sub">No penalty</span></button><button id="btn-ring-bell" class="cmd-btn"><span>Start Practice</span><span class="cmd-sub">Begin coaching</span></button>' : opening.html}
      </div>
    `
          : snap.phase === 'ending' && snap.finishCall
            ? `<div class="battle-log" role="status"><div class="finish-title">${snap.finishCall.title}</div><div>${snap.finishCall.why}</div></div>`
            : undefined;

  // One menu: everything he can do right now, then everything he cannot do yet and why
  const acting = [...snap.players, ...snap.rivals].find((u) => u.uid === snap.activeUnitUid);
  const theirs = acting !== undefined && !activePlayer;
  let cmdHtml =
    openingPanel ??
    `
    <div class="battle-log" aria-live="polite">
      ${acting && snap.phase !== 'intro' ? `<div class="turn-tag ${theirs ? 'theirs' : ''}">${theirs ? 'THEIR TURN' : 'YOUR TURN'}: ${acting.name}</div>` : ''}
      <div>${hudText(snap.logText)}</div>
    </div>`;
  if (!snap.graphicsInterrupted && !snap.loadingFighters && snap.phase === 'player_menu' && activePlayer && target) {
    ui.battleTargetUid = target.uid;
    const battle = ui.getBattleScene();
    if (battle) battle.aimedAt = target.uid;
    // What he can do comes first; what he cannot do yet fills the later pages
    const all = battle?.getMenu(target.uid) ?? [];
    const turnKey = `${snap.exchange}:${activePlayer.uid}:${target.uid}:${target.stance}`;
    if (turnKey !== ui.menuTurnKey) {
      ui.menuTurnKey = turnKey;
      ui.menuPage = 0;
    }
    // only what he can do right now (owner, December 26: greyed-out moves were clutter)
    const end = all.find((m) => m.key === 'end_turn' && !m.locked);
    const sorted = all.filter((m) => !m.locked && m.key !== 'end_turn');
    const capacity = Math.max(1, ui.menuFits - (end ? 1 : 0));
    const fits = sorted.length <= capacity;
    const per = fits ? sorted.length : Math.max(1, capacity - 1);
    const pages = Math.max(1, Math.ceil(sorted.length / Math.max(1, per)));
    ui.menuPage %= pages;
    const menu = sorted.slice(ui.menuPage * per, (ui.menuPage + 1) * per);
    cmdHtml = `
      <div class="cmd-head">
        <span>YOUR TURN: ${activePlayer.name} <em>on ${target.name}</em></span>
        <span class="cmd-purse">Stamina ${Math.round(activePlayer.sta)}${activePlayer.turnStamina ? ` · Turn ${Math.round(activePlayer.turnStamina.remaining)}/${activePlayer.turnStamina.initial}` : ''} <b>Momentum ${Math.round(activePlayer.momentum)}</b></span>
      ${
        aliveRivals.length > 1
          ? `<div class="cmd-targets">${aliveRivals
              .map(
                (r) =>
                  `<button class="btn-retro ${r.uid === target.uid ? 'primary' : ''}" data-target="${r.uid}">${r.name}</button>`
              )
              .join('')}</div>`
          : ''
      }
        ${practice ? '<button id="btn-exit-practice" class="btn-retro hud-btn-sm" aria-label="Exit practice">Exit</button>' : activePlayer.injury ? `<span class="badge-danger">${getInjuryLabel(activePlayer.injury)}</span>` : styleHint(activePlayer, target)}
      </div>
      ${practice ? practiceMenuDialogue(practice, all, snap.rivals[0]?.appearance.model) : ''}
      ${activePlayer.turnStamina && activePlayer.turnStamina.remaining < activePlayer.turnStamina.initial ? '<div class="cmd-notice">Rest and taunt are for a fresh turn.</div>' : ''}
      ${snap.actionNotice ? `<div class="cmd-notice" role="status">${hudText(snap.actionNotice)}</div>` : all.some((m) => m.locked === NO_GROUND_ROOM) ? '<div class="cmd-notice" role="status">Some ground moves need room. Drag away from ropes if available.</div>' : ''}
      <div class="cmd-grid cmd-scroll">
        ${menu
          .map(
            (m) => `<button class="cmd-btn ${m.tone ?? ''}" data-menu="${m.key}" ${m.locked ? 'disabled' : ''}>
              <span>${hudText(m.label)}</span><span class="cmd-sub">${m.locked ?? m.sub}</span>
            </button>`
          )
          .join('')}
        ${end ? '<button class="cmd-btn" data-menu="end_turn"><span>End turn</span><span class="cmd-sub">Pass to opponent</span></button>' : ''}
        ${pages > 1 ? `<button class="cmd-btn more" data-more><span>More moves</span><span class="cmd-sub">Page ${ui.menuPage + 1} of ${pages}</span></button>` : ''}
      </div>
    `;
  }

  if (!snap.graphicsInterrupted && snap.phase === 'post_match' && snap.postMatchChoices?.length) {
    cmdHtml = `
      <div class="cmd-head"><span>MATCH WON · Stamina ${Math.round(snap.players[0]?.sta ?? 0)}</span>${snap.result ? `<span>$${snap.result.cashEarned} &amp; +${snap.result.xpEarned} XP</span>` : ''}</div>
      <div class="battle-log" role="status">
        <div>${hudText(snap.logText)}</div>
        <small data-post-bell-receipt>${hudText(postBellReceipt(snap.result?.postMatchMoment, gameState.getRuleBreakerPayoutMultiplier(), snap.result?.popSummary?.ruleBreakerPenaltyPct))}</small>
      </div>
      <div class="cmd-grid battle-phase-actions post-bell-actions">
        ${snap.postMatchChoices
          .map(
            (m) => `<button class="cmd-btn ${m.tone ?? ''}" data-post-match="${m.key}" ${m.locked ? 'disabled' : ''}>
          <span>${hudText(m.label)}</span><span class="cmd-sub">${hudText(m.locked ?? m.sub)}</span>
        </button>`
          )
          .join('')}
      </div>`;
  }

  // Settled match summary stays in the same lower command panel.
  if ((snap.phase === 'victory' || snap.phase === 'defeat') && snap.result) {
    const r = snap.result;
    const pop = r.popSummary;
    const stakes = r.defeatStakes;
    const moment = r.postMatchMoment;
    cmdHtml = `
        <h2 class="modal-title result-title" style="color:${r.victory ? 'var(--gold)' : 'var(--crimson)'}">
            ${r.victory ? (r.isDQ ? 'WIN BY DISQUALIFICATION!' : r.isGauntlet ? `${snap.match.isRoyal ? 'BATTLE ROYAL' : 'GAUNTLET'} WINNER!!` : r.isChampionship ? 'NEW CHAMPION!!' : 'MATCH VICTORY!') : r.isDQ ? 'DISQUALIFIED!! (CAUGHT CHEATING)' : 'DEFEATED...'}
        </h2>
        <div class="battle-result-copy" tabindex="0" aria-label="Match results">
          ${r.victory && r.isChampionship ? `<img src="assets/sprites/prop_belt.png" class="title-belt" alt="Championship Belt" />` : ''}
          ${r.gymChapterCompleted ? '<div class="result-line good" role="status"><b>CHAPTER 1 COMPLETE!</b><br>You are the Gym Champion. Continue to the gym to train or rematch.</div>' : ''}
          ${r.finishText ? `<div class="result-finish">${hudText(r.finishText)}</div>` : ''}
          ${r.victory && r.isDQ && snap.match.titleTier ? `<div style="font-size:16px;color:var(--gold)">Titles do not change hands on a disqualification.</div>` : ''}
          <div class="card-meta result-earned">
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
              ? `<div class="result-rating"><span class="result-stars" aria-label="${pop.stars} out of 5 stars">${'★'.repeat(pop.stars)}<i>${'★'.repeat(5 - pop.stars)}</i></span><span class="result-line"><b>${pop.ratingLabel}</b> +${pop.popularityGain} popularity</span></div>
                 <div class="result-note">${gameState.data.gym ? 'Close, varied, noisy matches rate higher. Your popularity is tracked in the gym.' : 'Close, varied, noisy matches rate higher. Popularity gets you title shots.'}</div>
                 ${pop.managerNote ? `<div class="result-line">${pop.managerNote}</div>` : ''}
                 ${pop.ruleBreakerPenaltyPct ? `<div class="result-line bad">Known cheat: ${pop.ruleBreakerPenaltyPct}% less pay</div>` : ''}
                 ${pop.unlockedTitleShots.length > 0 ? `<div class="result-line good">You earned a title shot: ${pop.unlockedTitleShots.join(', ')}!</div>` : ''}`
              : ''
          }
          ${r.openingCheat ? `<div class="result-line bad">Opening cheap shot: ${r.openingCheat === 'caught' ? 'caught by the referee — disqualified' : 'escaped detection — cheating penalty applied'}</div>` : ''}
          ${r.openingRespectFace !== undefined ? `<div class="result-line good">Opening handshake: ${r.openingRespectFace > 0 ? '+' + r.openingRespectFace + ' Face' : 'Face already at maximum'}</div>` : ''}
          ${moment ? `<div class="result-line">${moment.ruleBreakerLevel !== undefined ? (moment.postBellAttacks ?? 1) + ' post-bell attack(s) — Rule Breaker XP' : moment.kind === 'celebration' ? 'You showed respect' : 'You rubbed it in'}: ${moment.postBellAttacks ? `+${moment.heelDelta ?? 0} Heel${moment.faceDelta ? ' · +' + moment.faceDelta + ' Face' : ''}` : moment.moralityDelta >= 0 ? `+${moment.moralityDelta} good guy` : `+${Math.abs(moment.moralityDelta)} bad guy`}, ${moment.popDelta >= 0 ? '+' : ''}${moment.popDelta} popularity</div>` : ''}
          ${r.levelUps.map((l) => `<div class="result-line ${/BROKEN|furious/i.test(l) ? 'bad' : 'good'}">${l}</div>`).join('')}
        </div>
        <div class="cmd-grid battle-phase-actions"><button id="btn-return-dojo" class="cmd-btn"><span>${gameState.data.gym ? 'CONTINUE TO GYM' : 'LEAVE THE RING'}</span></button></div>
    `;
  }

  if ((snap.phase === 'victory' || snap.phase === 'defeat') && snap.result && practice)
    cmdHtml = practiceResultPanel(snap);

  ui.root.innerHTML = `
    ${topHtml}
    <div class="battle-bottom">
      <div class="jrpg-box cmd-panel"${practiceMode ? ' data-practice="true"' : ''}>${cmdHtml}</div>
    </div>
  `;

  // Notify BattleScene if the mounted battle HUD/panel bounds changed so arena layout reserves real height
  const bottomEl = ui.root.querySelector<HTMLElement>('.battle-bottom');
  const topEl = ui.root.querySelector<HTMLElement>('.battle-top');
  const layoutKey = `${Math.round(bottomEl?.getBoundingClientRect().top ?? 0)}:${Math.round(
    topEl?.getBoundingClientRect().bottom ?? 0
  )}`;
  if (layoutKey !== ui.lastBattleLayoutKey) {
    ui.lastBattleLayoutKey = layoutKey;
    ui.game.events.emit('battle-ui-layout');
  }

  const grid = ui.root.querySelector<HTMLElement>('.cmd-scroll');
  const cell = grid?.querySelector<HTMLElement>('.cmd-btn');
  if (grid && cell) {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const rows = Math.max(1, Math.floor((grid.clientHeight + 5) / (cell.offsetHeight + 5)));
    if (columns * rows !== ui.menuFits) {
      ui.menuFits = columns * rows;
      renderBattleUI(ui);
      return;
    }
  }
  // after the rows are counted, so a smaller label never changes how many moves a page holds
  fitText(ui.root, '.cmd-btn > span, .fighter-name span');
  ui.root.querySelector('[data-more]')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_move');
    ui.menuPage += 1;
    renderBattleUI(ui);
  });

  // no button starts highlighted: a yellow first button read as a hint (owner, December 26); arrow keys add the cursor

  document.getElementById('btn-battle-mute')?.addEventListener('click', () => {
    sound.toggleMute();
    renderBattleUI(ui);
  });

  for (const choice of ['respect', 'decline'] as const) {
    document.getElementById('btn-pre-match-' + choice)?.addEventListener('click', (event) => {
      event.stopPropagation();
      ui.getBattleScene()?.ringBell(choice);
    });
  }
  ui.root.querySelectorAll<HTMLButtonElement>('[data-opening-attack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = decodeURIComponent(btn.dataset.openingAttack ?? '');
      if (key.startsWith('attack:')) ui.getBattleScene()?.ringBell(key as `attack:${string}`);
    });
  });
  document.getElementById('btn-ring-bell')?.addEventListener('click', () => {
    ui.getBattleScene()?.ringBell();
  });

  const leave = () => {
    sound.playSfx('sfx_menu_confirm');
    ui.getBattleScene()?.returnToDojo();
  };
  document.getElementById('btn-return-dojo')?.addEventListener('click', leave);
  document.getElementById('btn-cancel-booking')?.addEventListener('click', leave);
  document.getElementById('btn-exit-practice')?.addEventListener('click', leave);

  ui.root.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      ui.battleTargetUid = btn.dataset.target!;
      renderBattleUI(ui);
    });
  });

  ui.root.querySelectorAll<HTMLButtonElement>('[data-post-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playSfx('sfx_menu_confirm');
      ui.getBattleScene()?.doMenu(btn.dataset.postMatch!, '');
    });
  });

  ui.root.querySelectorAll<HTMLButtonElement>('[data-menu]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!ui.battleTargetUid) return;
      sound.playSfx('sfx_menu_confirm');
      ui.getBattleScene()?.doMenu(btn.dataset.menu!, ui.battleTargetUid);
    });
  });
}
