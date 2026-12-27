// Running into a wrestler on the map: fight, bail out, take an offer or walk on.
import { civilianName, ALL_WRESTLER_LIST, ITEMS, WRESTLER_TEMPLATES } from '../../data/roster';
import { dressedAsFan } from '../../systems/paperDoll';
import { sound } from '../../systems/audio';
import { talkHtml } from '../talk';
import { gameState } from '../../systems/gameState';
import type { RovingAltercation } from '../../types';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type EncounterUI = Pick<
  UIManager,
  | 'closeModal'
  | 'getDojoScene'
  | 'modalPayload'
  | 'renderOverworldHUD'
  | 'startCustomMatch'
>;

export function encounterHtml(ui: EncounterUI): string {
  if (!ui.modalPayload.altercation) return '';
  const alt = ui.modalPayload.altercation;
  const tpl = WRESTLER_TEMPLATES[alt.wrestlerId] ?? ALL_WRESTLER_LIST[1];
  const st = alt.stableId ? gameState.data.rivalStables.find((s) => s.id === alt.stableId) : null;
  const rank = st ? gameState.getRankings().find((r) => r.id === st.id)?.rank ?? 1 : 0;
  const affil = st ? `#${rank} ${st.name}` : 'Free Agent';
  const hasSec = gameState.data.protectionMatches > 0;
  const maxRoster = gameState.data.maxRosterSize || 4;
  const rosterFull = gameState.data.rosterIds.length >= maxRoster;

  const cash = gameState.data.cash;
  const first = tpl.name;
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
    const revenge = gameState.getActiveRevengePactBlockingTarget(alt.wrestlerId);
    says = mine ? 'Boss, get me out of here!' : revenge
      ? "You want a fight? Get me out of here and meet me in the arena."
      : 'Pay my bail or fight the guards to get me out.';
    note = revenge ? 'The promise clock keeps running. A riot costs a match.' : 'Lose a breakout and the cops want you even more.';
    buttons = `
      <button id="${mine ? 'btn-enc-bail-ally' : 'btn-enc-bail-only'}" class="btn-retro gold" ${cash >= bail ? '' : 'disabled'}>
        ${cash >= bail ? `Pay bail, $${bail}` : `Bail is $${bail}, you have $${cash}`}
      </button>
      ${!mine && !revenge && !rosterFull ? `<button id="btn-enc-bail-recruit" class="btn-retro" ${cash >= bail ? '' : 'disabled'}>Pay bail and recruit, $${bail}</button>` : ''}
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
  // A heckler is a man off the street, not the wrestler whose face he borrows: his own name and clothes
  const fan = alt.kind === 'fan_challenge';
  return talkHtml({
    who: fan ? { ...tpl, appearance: dressedAsFan(tpl.appearance) } : tpl,
    name: fan ? civilianName(tpl.id) : undefined,
    about: alt.kind === 'jail_inmate' ? 'Inmate' : fan ? 'Loudmouth fan' : `${tpl.archetype} • ${affil}`,
    says,
    note,
    buttons,
  });
}

export function bindEncounter(ui: EncounterUI): void {
  // Roving Wrestler Altercations (Fight, Area Matches, Jail Bail-Out, or Offer to Join)
  document.getElementById('btn-enc-area-fight')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt && alt.areaMatchType) {
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(
        gameState.createAreaMatch(alt.areaMatchType, alt.wrestlerId, {
          isFanChallenge: alt.kind === 'fan_challenge',
          stableId: alt.stableId,
        })
      );
    }
  });

  document.getElementById('btn-enc-bail-ally')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt && gameState.bailOutStablemate(alt.wrestlerId).ok) {
      sound.playSfx('sfx_victory');
      ui.getDojoScene()?.rebuildDojoScouts();
      ui.getDojoScene()?.celebrateEffect();
      ui.closeModal();
    }
  });

  document.getElementById('btn-enc-jailbreak-riot')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt) {
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(
        gameState.createJailbreakRiot(alt.wrestlerId, Boolean(alt.isLockedStablemate))
      );
    }
  });

  document.getElementById('btn-enc-bail-only')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (!alt) return;
    const res = gameState.payBailOnly(alt.wrestlerId);
    sound.playSfx(res.ok ? 'sfx_victory' : 'sfx_timing_miss');
    if (res.ok) ui.getDojoScene()?.rebuildDojoScouts();
    ui.closeModal();
  });

  document.getElementById('btn-enc-bail-recruit')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt) {
      const res = gameState.bailOutWrestler(alt.wrestlerId, alt.bailCost ?? 75);
      if (res.ok) {
        sound.playSfx('sfx_victory');
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.getDojoScene()?.celebrateEffect();
        ui.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
        ui.closeModal();
      }
    }
  });

  document.getElementById('btn-enc-fight')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt) {
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(gameState.createMatchAgainstWrestler(alt.wrestlerId, alt.stableId));
    }
  });

  document.getElementById('btn-enc-impress-fight')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt) {
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(
        gameState.createMatchAgainstWrestler(alt.wrestlerId, alt.stableId, { recruitOnWin: true })
      );
    }
  });

  document.getElementById('btn-enc-accept-money')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt) {
      const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
      const cost = alt.cashDemand ?? tpl?.recruitCost ?? 75;
      if (gameState.recruitWrestlerWithCondition(alt.wrestlerId, { costCash: cost, initialLoyalty: 62 })) {
        sound.playSfx('sfx_victory');
        gameState.pushNews(`SIGNED! ${tpl?.name ?? 'Wrestler'} joined ${gameState.data.stableName} for $${cost}!`);
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.getDojoScene()?.celebrateEffect();
        ui.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
        ui.closeModal();
      }
    }
  });

  document.getElementById('btn-enc-accept-item')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
    if (alt && alt.itemDemand) {
      const tpl = WRESTLER_TEMPLATES[alt.wrestlerId];
      const item = ITEMS[alt.itemDemand];
      const owned = Math.floor(Number(gameState.data.inventory[alt.itemDemand] ?? 0));
      if (owned < 1) {
        sound.playSfx('sfx_timing_miss');
        gameState.pushNews(`CANNOT RECRUIT! You don't own any ${item.name} in your inventory!`);
        ui.renderOverworldHUD();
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
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.getDojoScene()?.celebrateEffect();
        ui.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
        ui.closeModal();
      }
    }
  });

  document.getElementById('btn-enc-accept-revenge')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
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
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.getDojoScene()?.celebrateEffect();
        ui.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
        ui.closeModal();
      }
    }
  });

  document.getElementById('btn-enc-accept-promise')?.addEventListener('click', () => {
    const alt = ui.modalPayload.altercation;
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
        ui.getDojoScene()?.rebuildDojoScouts();
        ui.getDojoScene()?.celebrateEffect();
        ui.closeModal();
      } else {
        sound.playSfx('sfx_timing_miss');
        ui.closeModal();
      }
    }
  });

  document.getElementById('btn-enc-walk')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_move');
    ui.closeModal();
  });

  document.getElementById('btn-enc-dodge')?.addEventListener('click', () => {
    if (gameState.data.protectionMatches > 0) {
      sound.playSfx('sfx_menu_confirm');
    } else {
      gameState.data.cash = Math.max(0, gameState.data.cash - 25);
      sound.playSfx('sfx_timing_miss');
    }
    ui.closeModal();
  });
}
