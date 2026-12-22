import { WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../data/roster';
import { renderStyleBadgesHtml } from '../data/styles';
import { getWrestlerBelts } from '../systems/championships';
import { gameState } from '../systems/gameState';
import {
  getRelationshipsForWrestler,
  getTeamChemistryTier,
  getUnlockedTeamMoves,
} from '../systems/relationships';
import { computeSpotterBreakdown, getSpotterCandidates } from '../systems/trainingSystem';
import { getWrestlerMoralityProfile } from '../systems/worldSimulation';
import type { TitleTier } from '../types';

export function renderWrestlerInspectorHtml(wrestlerId: string): string {
  const d = gameState.data;
  const w = d.wrestlers[wrestlerId];
  const tpl = WRESTLER_TEMPLATES[wrestlerId];
  if (!w || !tpl) {
    return `<div style="padding:14px;color:#ff9f9f">Wrestler record not found.</div>`;
  }

  const morality = getWrestlerMoralityProfile(w);
  const stableLabel =
    w.stableId === 'player'
      ? `${d.stableName} (YOUR STABLE)`
      : w.stableId
      ? d.rivalStables.find((s) => s.id === w.stableId)?.name ?? 'Rival Stable'
      : 'Free Agent';
  const heldBelts = getWrestlerBelts(d, wrestlerId);
  const rels = getRelationshipsForWrestler(d, wrestlerId);
  const wpnDef = w.equippedWeaponId ? WEAPON_CATALOG[w.equippedWeaponId] : null;
  const conditionParts: string[] = [];
  if (w.criminalRecord?.inJail) {
    const mins = w.criminalRecord.sentence
      ? Math.ceil(w.criminalRecord.sentence.remainingSeconds / 60)
      : 3;
    conditionParts.push(`IN COUNTY JAIL (${mins}m left, Offense #${w.criminalRecord.offenses})`);
  }
  if (w.neckInjury) conditionParts.push('NECK INJURY');
  if (w.injuries?.length) conditionParts.push(`INJURIES: ${w.injuries.join(', ')}`);
  const conditionText = conditionParts.length > 0 ? conditionParts.join(' • ') : 'HEALTHY & ACTIVE';

  // Pairwise chemistry & team move unlock inspection against player stablemates & top relations
  const partnerIds = Array.from(
    new Set([
      ...d.rosterIds.filter((id) => id !== wrestlerId),
      ...rels.slice(0, 6).map((r) => r.partnerId),
    ])
  );

  const relRowsHtml =
    partnerIds.length === 0
      ? `<div style="font-size:12px;color:#94a3b8">No recorded relationships yet. Train, win, or clash to build history!</div>`
      : partnerIds
          .map((pid) => {
            const pTpl = WRESTLER_TEMPLATES[pid];
            const info = getUnlockedTeamMoves(d, wrestlerId, pid);
            const tier = getTeamChemistryTier(info.chemistry);
            const rel = d.relationships[wrestlerId < pid ? `${wrestlerId}__${pid}` : `${pid}__${wrestlerId}`];
            const movesHtml =
              info.unlocked.length > 0
                ? info.unlocked
                    .map(
                      (m) =>
                        `<span style="display:inline-block;padding:2px 6px;margin:2px 4px 2px 0;border-radius:4px;background:#1e293b;border:1px solid ${tier.color};font-size:10px;color:#f8fafc">T${m.tier}: ${m.name}</span>`
                    )
                    .join('')
                : `<span style="font-size:11px;color:#94a3b8">No team moves unlocked yet</span>`;
            return `
              <div style="padding:8px;border-radius:6px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.22);margin-bottom:6px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                  <strong style="color:#f8fafc;font-size:12px">${pTpl?.name ?? pid}</strong>
                  <span style="font-size:11px;color:${tier.color};font-weight:700">${tier.label} • CHEM ${info.chemistry}/100 • AFF ${info.affinity >= 0 ? '+' : ''}${info.affinity}</span>
                </div>
                <div style="font-size:11px;color:#cbd5e1;margin-top:3px">
                  Wins Together: ${rel?.matchesWonTogether ?? 0} • Trained: ${rel?.trainingSessionsTogether ?? 0} • Saves/Assists: ${(rel?.savesAndDefenses ?? 0) + (rel?.overworldAssists ?? 0)} • Grudge: ${rel?.grudgeLevel ?? 0}
                </div>
                <div style="margin-top:4px">${movesHtml}</div>
                <div style="font-size:10px;color:#94a3b8;margin-top:3px">${info.requirementText}</div>
              </div>
            `;
          })
          .join('');

  const promisesHtml =
    w.promises && w.promises.length > 0
      ? w.promises
          .map(
            (p) => `
          <div style="padding:8px;border-radius:6px;background:rgba(127,29,29,0.35);border:1px solid #ef4444;margin-bottom:6px;font-size:11px">
            <div style="font-weight:700;color:#fca5a5">${p.type.toUpperCase()} PROMISE • ${p.matchesLeft} MATCH(ES) LEFT</div>
            <div><strong>Requester:</strong> ${tpl.name}${p.targetWrestlerName ? ` • <strong>Target:</strong> ${p.targetWrestlerName}` : ''}</div>
            <div><strong>Why:</strong> ${p.reason}</div>
            <div><strong>Fulfillment:</strong> ${p.criteriaText}</div>
            <div style="color:#ffd447"><strong>If Broken:</strong> ${p.failureConsequence}</div>
          </div>
        `
          )
          .join('')
      : `<div style="font-size:12px;color:#94a3b8">No outstanding promises or revenge pacts.</div>`;

  const beltHistoryHtml =
    heldBelts.length > 0 || (w.championshipHistory && w.championshipHistory.length > 0)
      ? `
        ${heldBelts
          .map(
            (b) =>
              `<div style="color:#ffd447;font-size:12px;font-weight:700">★ CURRENT ${b.name.toUpperCase()} (${b.defenses} Defenses • ${b.venueName})</div>`
          )
          .join('')}
        ${(w.championshipHistory ?? [])
          .slice(-4)
          .map((h) => `<div style="font-size:11px;color:#cbd5e1">• ${h}</div>`)
          .join('')}
      `
      : `<div style="font-size:12px;color:#94a3b8">No championship reigns yet.</div>`;

  return `
    <div style="display:flex;flex-direction:column;gap:10px;text-align:left;max-height:66vh;overflow-y:auto;padding-right:4px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;padding:10px;border-radius:8px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,212,71,0.35)">
        <div>
          <div style="font-size:15px;font-weight:800;color:#ffd447">${tpl.name} <span style="font-size:11px;color:#94a3b8">(${tpl.nickname})</span></div>
          <div style="margin:4px 0">${renderStyleBadgesHtml(tpl.styles)}</div>
          <div style="font-size:11px;color:#cbd5e1">Stable: <strong>${stableLabel}</strong> • Location: <strong>${(w.currentLocation ?? 'dojo').toUpperCase()}</strong></div>
          <div style="font-size:11px;color:${conditionParts.length > 0 ? '#ff6b6b' : '#2ed573'};font-weight:700;margin-top:2px">${conditionText}</div>
        </div>
        <div style="text-align:right;font-size:11px">
          <div>LV <strong>${w.level}</strong> • Record: <strong style="color:#2ed573">${w.wins}W</strong>-<strong style="color:#ff6b6b">${w.losses}L</strong></div>
          <div>Loyalty: <strong>${w.loyalty}/100</strong> • Pop: <strong>${w.popularity}</strong></div>
          <div style="color:${morality.color};font-weight:700">${morality.label} (FACE ${w.faceMeter} / HEEL ${w.heelMeter})</div>
          <div>Rule Breaker LV ${w.ruleBreakerLevel} • Arrests: ${w.criminalRecord?.totalArrests ?? 0}</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;font-size:11px;padding:8px;border-radius:6px;background:rgba(15,23,42,0.7)">
        <div>HP: <strong>${w.hp}/${w.maxHp}</strong></div>
        <div>STA: <strong>${w.sta}/${w.maxSta}</strong></div>
        <div>STR: <strong>${w.strike}</strong></div>
        <div>GRP: <strong>${w.grapple}</strong></div>
        <div>DEF: <strong>${w.def}</strong></div>
        <div>SPD: <strong>${w.spd}</strong></div>
        <div style="grid-column:1/-1">Equipment / Weapon: <strong>${wpnDef ? wpnDef.name : 'Unarmed'}</strong></div>
      </div>

      <div>
        <div style="font-size:11px;font-weight:800;color:#ffd447;margin-bottom:4px">CHAMPIONSHIPS & HISTORY</div>
        ${beltHistoryHtml}
      </div>

      <div>
        <div style="font-size:11px;font-weight:800;color:#fca5a5;margin-bottom:4px">OUTSTANDING PROMISES & REVENGE PACTS</div>
        ${promisesHtml}
      </div>

      <div>
        <div style="font-size:11px;font-weight:800;color:#38d9ff;margin-bottom:4px">PAIRWISE RELATIONSHIPS & TEAM CHEMISTRY</div>
        ${relRowsHtml}
      </div>
    </div>
  `;
}

export function renderSpotterSelectorHtml(
  traineeId: string,
  station: 'heavy_bag' | 'squat_rack'
): string {
  const d = gameState.data;
  const candidates = getSpotterCandidates(d, traineeId);
  const currentId = d.selectedSpotterId;
  const breakdown = computeSpotterBreakdown(d, traineeId, station, currentId);

  const buttonsHtml = [
    `<button class="btn-retro ${!currentId ? 'gold' : ''}" data-select-spotter="" style="font-size:11px;padding:6px 8px">SOLO (NO SPOTTER)</button>`,
    ...candidates.map((c) => {
      const selected = currentId === c.id;
      const label = c.eligible
        ? `${c.name.split(' ')[0]} (SC ${c.spotterScore} • CHEM ${c.chemistry})`
        : `${c.name.split(' ')[0]} (${c.ineligibleReason})`;
      return `<button class="btn-retro ${selected ? 'gold' : ''}" data-select-spotter="${c.id}" ${
        c.eligible ? '' : 'disabled'
      } style="font-size:11px;padding:6px 8px">${label}</button>`;
    }),
  ].join('');

  return `
    <div style="padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.8);border:1px solid rgba(56,217,255,0.3);margin-bottom:8px;text-align:left">
      <div style="font-size:11px;font-weight:800;color:#38d9ff;margin-bottom:5px">SELECT TRAINING PARTNER / SPOTTER:</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">${buttonsHtml}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:4px;font-size:11px;color:#cbd5e1">
        <div>Partner: <strong style="color:#ffd447">${breakdown.spotterName}</strong></div>
        <div>O2 Drain: <strong>${Math.round(breakdown.o2DrainMult * 100)}%</strong></div>
        <div>Extra Time: <strong>+${breakdown.extraTimeSec}s</strong></div>
        <div>Timing Window: <strong>${Math.round(breakdown.rhythmWindowMult * 100)}%</strong></div>
        <div>Injury Risk Red.: <strong>-${breakdown.injuryRiskReductionPct}%</strong></div>
        <div>Bonus Gain: <strong>+${breakdown.statBonus}</strong> • Chem: <strong>+${breakdown.expectedChemGain}</strong></div>
      </div>
    </div>
  `;
}

export function renderChampionshipsBoardHtml(): string {
  const d = gameState.data;
  if (!d.championships) return '';
  return (['singles', 'tag', 'trios'] as TitleTier[])
    .map((tier) => {
      const belt = d.championships[tier];
      if (!belt) return '';
      const holders = belt.holderIds
        .map((id) => WRESTLER_TEMPLATES[id]?.name ?? id)
        .join(' & ');
      const lastReign = belt.history[belt.history.length - 1];
      return `
        <div style="padding:6px 8px;border-radius:6px;background:rgba(15,23,42,0.75);border:1px solid rgba(255,212,71,0.3);margin-bottom:5px;font-size:11px">
          <div style="color:#ffd447;font-weight:800">★ ${belt.name.toUpperCase()} (${belt.venueName})</div>
          <div>Holders: <strong>${holders || 'Vacant'}</strong> (${lastReign?.stableName ?? 'Independent'}) • Defenses: <strong>${belt.defenses}</strong></div>
          <div style="color:#94a3b8;font-size:10px">Division: ${belt.division} • Last change: ${lastReign?.howChanged ?? 'Inaugural'} • Total Reigns: ${belt.history.length}</div>
        </div>
      `;
    })
    .join('');
}
