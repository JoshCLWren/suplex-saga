// Arrest, the cell, the cellmate, the guard and the front desk.
import { ALL_WRESTLER_LIST, STAFF, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { talkHtml } from '../talk';
import { guardGossip } from '../../systems/guard';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type JailUI = Pick<
  UIManager,
  'closeModal' | 'getDojoScene' | 'guardSays' | 'openModal' | 'renderOverworldHUD' | 'startCustomMatch'
>;

export function arrestedHtml(_ui: JailUI): string {
  const d = gameState.data;
  const js = d.jailSentence;
  const ownBail = 40 + d.wantedLevel * 15;
  const cmName = js ? (WRESTLER_TEMPLATES[js.cellmateId]?.name ?? 'Cellmate') : 'Cellmate';
  const clock = js ? formatSentenceClock(js.remainingSeconds) : '03:00';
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
          <button id="btn-pay-own-bail" class="btn-retro gold" ${d.cash >= ownBail ? '' : 'disabled'}>${d.cash >= ownBail ? `PAY BAIL ($${ownBail})` : `BAIL IS $${ownBail}, YOU HAVE $${d.cash}`}</button>
          <button id="btn-attempt-breakout" class="btn-retro primary">ATTEMPT BREAKOUT! (COP WRESTLERS)</button>
          <button id="btn-enter-cell" class="btn-retro">ENTER CELL #2</button>
        </div>
      </div>
    </div>
  `;
}

export function cellmateHtml(_ui: JailUI): string {
  const js = gameState.data.jailSentence;
  const cmTpl = js ? (WRESTLER_TEMPLATES[js.cellmateId] ?? ALL_WRESTLER_LIST[12]) : ALL_WRESTLER_LIST[12];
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

export function copHtml(_ui: JailUI): string {
  const d = gameState.data;
  const ownBail = 40 + d.wantedLevel * 15;
  const bribeCost = 65 + d.wantedLevel * 20;
  const cmName = d.jailSentence
    ? (WRESTLER_TEMPLATES[d.jailSentence.cellmateId]?.name ?? 'your cellmate')
    : 'an inmate';
  return talkHtml({
    who: STAFF.officer,
    name: STAFF.officer.name,
    about: 'County Police',
    says: "Trying to break out, tough guy? We'll let you walk early, if you do something for us.",
    buttons: `
      <button id="btn-cop-match" class="btn-retro primary">Beat you both in a match<small>Win and you walk free</small></button>
      <button id="btn-cop-bribe" class="btn-retro gold" ${d.cash >= bribeCost ? '' : 'disabled'}>Slip him $${bribeCost}<small>You walk free, +10 heel</small></button>
      <button id="btn-cop-prison-hit" class="btn-retro">Beat up ${cmName} for them<small>Win and you walk free, +12 heel</small></button>
      <button id="btn-pay-own-bail" class="btn-retro" ${d.cash >= ownBail ? '' : 'disabled'}>${d.cash >= ownBail ? `Pay bail, $${ownBail}` : `Bail is $${ownBail}, you have $${d.cash}`}</button>
      <button id="btn-close-modal" class="btn-retro">Back to my cell</button>`,
  });
}

export function guardTalkHtml(ui: JailUI): string {
  const d = gameState.data;
  const bribe = 65 + d.wantedLevel * 20;
  return talkHtml({
    who: STAFF.officer,
    name: STAFF.officer.name,
    about: 'On the desk',
    says: ui.guardSays,
    buttons: `
      <button id="btn-guard-gossip" class="btn-retro primary">"What's going on in here?"<small>Hear the talk</small></button>
      <button id="btn-guard-sign" class="btn-retro gold" ${d.guard.signed ? 'disabled' : ''}>Sign him an autograph<small>${d.guard.signed ? 'He has one' : d.inJail ? '+popularity, shorter stay' : '+popularity, +face'}</small></button>
      <button id="btn-guard-insult" class="btn-retro" ${d.guard.insulted ? 'disabled' : ''}>Mouth off<small>${d.guard.insulted ? 'He stopped listening' : d.inJail ? '+heel, longer stay' : '+heel'}</small></button>
      ${d.inJail ? `<button id="btn-cop-bribe" class="btn-retro" ${d.cash >= bribe ? '' : 'disabled'}>Slip him $${bribe}<small>You walk free, +10 heel</small></button>` : ''}
      <button id="btn-close-modal" class="btn-retro">Walk away</button>`,
  });
}

export function jailDeskHtml(_ui: JailUI): string {
  const d = gameState.data;
  const js = d.jailSentence;
  const ownBail = 40 + d.wantedLevel * 15;
  const allyBail = 50 + d.wantedLevel * 15;
  const warrantCost = d.wantedLevel * 45;
  const wantedStars = d.wantedLevel > 0 ? '★'.repeat(d.wantedLevel) : 'NONE (0/5)';
  const sentenceClock = js ? formatSentenceClock(js.remainingSeconds) : '00:00';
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
        <button id="btn-talk-guard" class="btn-retro primary">TALK TO THE GUARD</button>
        ${lockedAlliesHtml}
        ${gameState
          .visitableInmateIds()
          .map(
            (id) => `
          <button class="btn-retro" data-visit-inmate="${id}">Visit ${WRESTLER_TEMPLATES[id].name}
            ${gameState.getActiveRevengePactBlockingTarget(id) ? '<small>Revenge target</small>' : ''}
          </button>`
          )
          .join('')}
        ${
          d.inJail
            ? `<div class="jrpg-card active-card" style="text-align:left;border-color:var(--crimson)">
                <div class="stat-row"><span>ACTIVE SENTENCE (OFFENSE #${js?.offenseNumber ?? 1})</span><strong style="color:#ff8a93">${sentenceClock}</strong></div>
                <div class="stat-row"><span>BASE FIBONACCI / MORALITY BUFF</span><span style="color:var(--emerald)">${js?.baseMinutes ?? 3}m base (${js?.reductionPct ?? 0}% Face Reduction)</span></div>
              </div>
              <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
                <button id="btn-pay-own-bail" class="btn-retro gold" ${d.cash >= ownBail ? '' : 'disabled'}>${d.cash >= ownBail ? `PAY BAIL ($${ownBail})` : `BAIL IS $${ownBail}, YOU HAVE $${d.cash}`}</button>
                <button id="btn-attempt-breakout" class="btn-retro primary">ATTEMPT BREAKOUT! (COP WRESTLERS)</button>
                <button id="btn-jailbreak-brawl" class="btn-retro">JAILBREAK RIOT ($0)</button>
              </div>`
            : `<div class="card-meta" style="font-size:16px;color:var(--text)">
                Choose an inmate to pay bail or fight the guards for his release.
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

export function bindJail(ui: JailUI): void {
  document.getElementById('btn-clear-warrant')?.addEventListener('click', () => {
    const res = gameState.clearWantedWarrant();
    if (res.ok) {
      sound.playSfx('sfx_timing_perfect');
      ui.renderOverworldHUD();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-visit-inmate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.visitInmate!;
      if (!gameState.isWrestlerJailed(id)) return ui.renderOverworldHUD();
      ui.openModal('encounter', { altercation: gameState.buildRoomEncounter(id, null, 'jail', { isJailed: true }) });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-bail-ally]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const allyId = btn.dataset.bailAlly!;
      if (gameState.bailOutStablemate(allyId).ok) {
        sound.playSfx('sfx_victory');
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-riot-ally]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const allyId = btn.dataset.riotAlly!;
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(gameState.createJailbreakRiot(allyId, true));
    });
  });

  document.getElementById('btn-pay-own-bail')?.addEventListener('click', () => {
    // Only open the cell if the bail was really paid, or he is snapped straight back inside
    if (!gameState.payOwnBail().ok) return;
    sound.playSfx('sfx_timing_perfect');
    ui.getDojoScene()?.releaseFromCell();
    ui.closeModal();
  });

  document.getElementById('btn-enter-cell')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_confirm');
    ui.closeModal();
  });

  document.getElementById('btn-attempt-breakout')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    ui.openModal('cop_confrontation');
  });

  document.getElementById('btn-talk-guard')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_confirm');
    ui.guardSays = gameState.data.inJail ? 'You again. What do you want?' : 'Visiting? Keep it short.';
    ui.openModal('guard_talk');
  });

  const guardAnswers = (id: string, says: () => string) =>
    document.getElementById(id)?.addEventListener('click', () => {
      ui.guardSays = says();
      sound.playSfx('sfx_menu_confirm');
      ui.renderOverworldHUD();
    });

  guardAnswers('btn-guard-gossip', () => {
    const d = gameState.data;
    const inside = [...d.jailedWrestlerIds, ...d.jailedRosterIds]
      .map((id) => WRESTLER_TEMPLATES[id]?.name)
      .filter((n): n is string => Boolean(n));
    return guardGossip(
      {
        inside,
        champion: gameState.getTitleHolder('singles').name,
        latest: d.recentNews.find((n) => !n.includes('indie circuit')),
      },
      Math.random()
    );
  });

  guardAnswers('btn-guard-sign', () => {
    gameState.signForGuard();
    return gameState.data.inJail
      ? "For my kid. ...Alright, I'll lose some of your paperwork."
      : "For my kid. He'll flip!";
  });

  guardAnswers('btn-guard-insult', () => {
    gameState.mouthOffToGuard();
    return gameState.data.inJail
      ? 'Funny man. Funny men stay longer.'
      : 'Say that again from inside a cell, tough guy.';
  });

  document.getElementById('btn-cop-bribe')?.addEventListener('click', () => {
    const res = gameState.bribeCopsForRelease();
    if (res.ok) {
      sound.playSfx('sfx_timing_perfect');
      ui.getDojoScene()?.releaseFromCell();
      ui.closeModal();
    } else {
      sound.playSfx('sfx_timing_miss');
    }
  });

  document.getElementById('btn-cop-match')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    ui.startCustomMatch(gameState.createCopWrestlerMatch());
  });

  document.getElementById('btn-cop-prison-hit')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    ui.startCustomMatch(gameState.createPrisonHitMatch());
  });

  document.getElementById('btn-cellmate-befriend')?.addEventListener('click', () => {
    gameState.interactWithCellmate('befriend');
    sound.playSfx('sfx_menu_confirm');
    ui.renderOverworldHUD();
  });

  document.getElementById('btn-cellmate-antagonize')?.addEventListener('click', () => {
    gameState.interactWithCellmate('antagonize');
    sound.playSfx('sfx_slam');
    ui.renderOverworldHUD();
  });

  document.getElementById('btn-cellmate-fight')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    const cmId = gameState.data.jailSentence?.cellmateId;
    ui.startCustomMatch(gameState.createPrisonHitMatch(cmId));
  });

  document.getElementById('btn-jailbreak-brawl')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    const lockedAlly = gameState.data.jailedRosterIds[0];
    ui.startCustomMatch(gameState.createJailbreakRiot(lockedAlly, Boolean(lockedAlly)));
  });

  document.getElementById('btn-cellblock-exhibition')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    const opp = ALL_WRESTLER_LIST[18]?.id ?? 'w_19';
    ui.startCustomMatch(gameState.createAreaMatch('cellblock_brawl', opp));
  });
}

export function formatSentenceClock(secs: number): string {
  const s = Math.max(0, Math.ceil(secs));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
