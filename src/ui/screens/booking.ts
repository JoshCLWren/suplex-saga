// The ring: title shots, quick fights, special matches and the rival stables.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { quickFightTeams } from '../../systems/earlyBooking';
import { titleShotLines } from '../../systems/titleShot';
import { gameState, TITLE_BRIBE_COST } from '../../systems/gameState';
import type { MatchDef, MatchFormat, TitleTier } from '../../types';
import type { UIManager } from '../UIManager';
import { shortBy } from './shortBy';
import { bindGrudges, grudgeRowsHtml } from './grudges';

const FIGHT_SIZES = [
  { format: '1v1', size: 1, label: '1 v 1', short: '1v1', sub: 'Singles' },
  { format: 'tag', size: 2, label: 'TAG TEAM', short: 'TAG', sub: '2 v 2, partners on the apron' },
  { format: 'trios', size: 3, label: 'TRIOS', short: '3v3', sub: '3 v 3' },
] as const satisfies ReadonlyArray<{ format: MatchFormat; size: number; label: string; short: string; sub: string }>;
const SPECIAL_FEES = {
  royal: 0,
  gauntlet: 0,
  elimination: 0,
  hardcore: 120,
  cage: 150,
  handicap_1v2: 125,
  handicap_2v3: 180,
} as const;
type SpecialMatch = keyof typeof SPECIAL_FEES;

/** All this screen may touch of the UI manager. */
export type BookingUI = Pick<UIManager, 'openModal' | 'renderOverworldHUD' | 'startCustomMatch'>;

export function bookingHtml(_ui: BookingUI): string {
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
          <div class="card-meta">${titleShotLines(d, tier)
            .map((line) => `<div>${line}</div>`)
            .join('')}</div>
          ${
            held
              ? `<button class="btn-retro gold" data-title-match="${tier}" ${enoughParty && defendersReady ? '' : 'disabled'}>${!defendersReady ? 'NO ELIGIBLE CHALLENGERS' : 'DEFEND BELT'}</button>`
              : shot
                ? `<button class="btn-retro primary" data-title-match="${tier}" ${enoughParty && defendersReady ? '' : 'disabled'}>${!enoughParty ? `NEED ${minParty} WRESTLERS` : !defendersReady ? `DEFENDERS OUT (${eligibleDefenders}/${minParty})` : 'FIGHT FOR TITLE!'}</button>`
                : `<button class="btn-retro" data-bribe-tier="${tier}" ${canBribe ? '' : 'disabled'}>${canBribe ? `BRIBE PROMOTER ($${bribeCost})` : `BRIBE IS ${shortBy(bribeCost, d.cash)}`}</button>`
          }
        </div>
      `;
    })
    .join('');

  const crew = gameState.getActiveRoster().length;
  const ready = (id: string) => {
    const st = d.rivalStables.find((r) => r.id === id);
    return st ? gameState.getAvailableMembersForStable(st).length : 0;
  };
  const most = Math.max(0, ...d.rivalStables.map((r) => ready(r.id)));
  const why = (size: number) =>
    crew < size ? `Needs ${size} of your men` : most < size ? 'No rival team is ready' : '';
  const quick = FIGHT_SIZES.map(
    ({ format, size, label, sub }) => `
      <button class="fight-btn" data-quick-fight="${format}" ${why(size) ? 'disabled' : ''}>
        <b>${label}</b><span>${why(size) || sub}</span>
      </button>`
  ).join('');

  const specials: Array<{ id: SpecialMatch; name: string; what: string; purse: string; locked: string }> = [
    {
      id: 'royal',
      name: 'BATTLE ROYAL',
      what: '10 men at once. Throw them over the top. Last man in wins.',
      purse: '$320',
      locked: '',
    },
    ...(d.battleRoyalAvailable
      ? [
          {
            id: 'gauntlet' as const,
            name: '20-MAN GAUNTLET',
            what: 'Special event. One at a time, over the top. Wins a title shot.',
            purse: '$450',
            locked: '',
          },
        ]
      : []),
    {
      id: 'elimination',
      name: 'ELIMINATION',
      what: '2v2 or 3v3. Beat every man on their team.',
      purse: 'Free entry',
      locked: why(2),
    },
    { id: 'hardcore', name: 'HARDCORE', what: 'Weapons are legal. No disqualification.', purse: '$265', locked: '' },
    { id: 'cage', name: 'STEEL CAGE', what: 'Pin him, make him tap, or climb out.', purse: '$280', locked: '' },
    { id: 'handicap_1v2', name: 'HANDICAP 1v2', what: 'You against two.', purse: '$250', locked: '' },
    {
      id: 'handicap_2v3',
      name: 'HANDICAP 2v3',
      what: 'Two of you against three.',
      purse: '$360',
      locked: crew < 2 ? 'Needs 2 of your men' : '',
    },
  ];
  const special = specials.map((m) => {
    const fee = SPECIAL_FEES[m.id];
    return { ...m, fee, locked: m.locked || (d.cash < fee ? `Costs ${shortBy(fee, d.cash)}` : '') };
  });
  const specialRow = (m: (typeof special)[number]) => `
    <button class="fight-row" data-special="${m.id}" ${m.locked ? 'disabled' : ''}>
      <span><b>${m.name}</b><small>${m.what}</small></span>
      <em>${m.locked || (m.fee ? `Pay $${m.fee}` : 'Free')}<small>${m.purse === 'Free entry' ? '' : `Win ${m.purse}`}</small></em>
    </button>`;
  const locked = special.filter((m) => m.locked);

  const rivalRows = d.rivalStables
    .map((st) => {
      const n = ready(st.id);
      const rank = gameState.getRankings().find((r) => r.id === st.id)?.rank ?? 1;
      return `
        <div class="fight-row">
          <span><b>#${rank} ${st.name}</b><small>${st.wins} ${st.wins === 1 ? 'win' : 'wins'}, ${st.losses} ${st.losses === 1 ? 'loss' : 'losses'}${n === 0 ? '. Nobody free to fight' : ''}</small></span>
          <div class="fight-sizes">${FIGHT_SIZES.map(
            ({ format, size, short }) =>
              `<button class="btn-retro hud-btn-sm" data-fight-stable="${st.id}" data-format="${format}" ${crew < size || n < size ? 'disabled' : ''}>${short}</button>`
          ).join('')}</div>
        </div>`;
    })
    .join('');

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">BOOK A MATCH</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="btn-ring-drills" class="btn-retro gold hud-btn-sm">RING DRILLS</button>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
        </div>
        ${grudgeRowsHtml()}
        <div class="fight-now">${quick}</div>
        <h3 class="fight-head">SPECIAL MATCHES</h3>
        ${special
          .filter((m) => !m.locked)
          .map(specialRow)
          .join('')}
        ${locked.length ? `<details class="fight-more"><summary>${locked.length} more you can't enter yet</summary>${locked.map(specialRow).join('')}</details>` : ''}
        <h3 class="fight-head">PICK YOUR RIVAL</h3>
        ${rivalRows}
        <h3 class="fight-head">TITLES</h3>
        <div class="card-grid">${titleCards}</div>
      </div>
    </div>
  `;
}

export function bindBooking(ui: BookingUI): void {
  bindGrudges(ui);
  document.getElementById('btn-ring-drills')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('train', { station: 'ring_drills' });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-special]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.special as SpecialMatch;
      const fee = SPECIAL_FEES[kind];
      if (gameState.data.cash < fee) return;
      const book: Record<SpecialMatch, () => MatchDef | null> = {
        royal: () => gameState.createRoyal(),
        gauntlet: () => gameState.createGauntlet(),
        elimination: () => gameState.createEliminationMatch(),
        hardcore: () => gameState.createHardcoreMatch(),
        cage: () => gameState.createSteelCageMatch(),
        handicap_1v2: () => gameState.createHandicapMatch('handicap_1v2'),
        handicap_2v3: () => gameState.createHandicapMatch('handicap_2v3'),
      };
      const match = book[kind]();
      // Only a match that is really on costs anything
      if (match && fee > 0) {
        gameState.data.cash -= fee;
        void gameState.saveNow();
      }
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(match);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-fight]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { format, size } = FIGHT_SIZES.find((f) => f.format === btn.dataset.quickFight)!;
      const able = gameState.data.rivalStables.filter((r) => gameState.getAvailableMembersForStable(r).length >= size);
      const stylesOf = (id: string | undefined) => WRESTLER_TEMPLATES[id ?? '']?.styles ?? [];
      const teams = quickFightTeams(able, gameState.data.wins, stylesOf(gameState.getActiveRoster()[0]?.id), (r) =>
        stylesOf(gameState.getAvailableMembersForStable(r)[0])
      );
      const pick = teams[Math.floor(Math.random() * teams.length)];
      if (!pick) return;
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(gameState.createRandomMatchForStable(pick.id, format));
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-bribe-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.dataset.bribeTier as TitleTier;
      const res = gameState.bribePromoterForTitleShot(tier);
      if (res.ok) {
        sound.playSfx('sfx_victory');
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-title-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.dataset.titleMatch as TitleTier;
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(gameState.createTitleMatch(tier));
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-fight-stable]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stId = btn.dataset.fightStable!;
      sound.playSfx('sfx_menu_confirm');
      ui.startCustomMatch(gameState.createRandomMatchForStable(stId, btn.dataset.format as MatchFormat | undefined));
    });
  });
}
