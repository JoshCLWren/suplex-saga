import { beforeEach, describe, expect, it } from 'vitest';
import { awardChampionship, isWrestlerBeltHolder } from '../src/systems/championships';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { getRelationshipReadonly, getStylePairTeamMoves, getUnlockedTeamMoves } from '../src/systems/relationships';
import { computeSpotterBreakdown } from '../src/systems/trainingSystem';
import {
  adjustWrestlerMorality,
  evaluateNpcDecision,
  grantWrestlerXp,
  imprisonWrestler,
  releaseWrestlerFromJail,
  simulateRivalStableMatch,
  tickAllJailSentences,
} from '../src/systems/worldSimulation';
import { ALL_WRESTLER_LIST } from '../src/data/roster';

// Minimal in-memory localStorage mock for Node Vitest save/load round-trip test
const memStore = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => memStore.set(k, v),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

describe('Suplex Saga — Persistent Wrestling World Verification (Scenarios 1–13)', () => {
  beforeEach(() => {
    memStore.clear();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.draftCompleted = true;
    gameState.data.cash = 1000;
  });

  it('1 & 2. Recruit, level up, lose via betrayal -> defectors form competing stable with progression intact', () => {
    expect(Object.keys(gameState.data.wrestlers).length).toBe(64);
    const recruitId = 'troy';
    const mate2Id = 'kaito';
    expect(gameState.recruitWrestlerWithCondition(recruitId, { initialLoyalty: 40 })).toBe(true);
    expect(gameState.recruitWrestlerWithCondition(mate2Id, { initialLoyalty: 20 })).toBe(true);

    // Level up Troy significantly
    const troy = gameState.getWrestler(recruitId)!;
    grantWrestlerXp(troy, 500);
    const savedLevel = troy.level;
    const savedStrike = troy.strike;
    expect(savedLevel).toBeGreaterThan(2);

    // Trigger Double-Cross betrayal and LOSE
    const dcMatch = gameState.createDoubleCrossMatch(recruitId);
    const prevStableCount = gameState.data.rivalStables.length;
    const defeat = gameState.applyMatchDefeat(dcMatch);

    expect(defeat.newRivalStableName).toBeTruthy();
    expect(gameState.data.rivalStables.length).toBe(prevStableCount + 1);
    expect(gameState.data.rosterIds.includes(recruitId)).toBe(false);

    // Defector physically appears in the new competing stable with ALL progression intact (plus XP earned from beating you!)
    const newStable = gameState.data.rivalStables.find((s) => s.memberIds.includes(recruitId));
    expect(newStable).toBeDefined();
    const persistentTroy = gameState.getWrestler(recruitId)!;
    expect(persistentTroy).toBeDefined();
    expect(persistentTroy.level).toBeGreaterThanOrEqual(savedLevel);
    expect(persistentTroy.strike).toBeGreaterThanOrEqual(savedStrike);
    expect(persistentTroy.stableId).toBe(newStable!.id);

    // Encountering them in a later match hydrates their exact persistent stats!
    if (gameState.isWrestlerJailed(recruitId)) {
      releaseWrestlerFromJail(gameState.data, recruitId, 'arena');
    }
    const rematch = gameState.createMatchAgainstWrestler(recruitId, newStable!.id, { forcedFormat: '1v1' });
    const troyUnit = rematch.rivals.find((r) => r.id === recruitId);
    expect(troyUnit).toBeDefined();
    expect(troyUnit!.strike).toBe(persistentTroy.strike);

    // Mutual betrayal rivalry recorded
    expect(persistentTroy.rivalIds.includes('rocco')).toBe(true);
    const rel = getRelationshipReadonly(gameState.data, 'rocco', recruitId);
    expect(rel?.betrayals).toBeGreaterThanOrEqual(1);
  });

  it('3. Training & winning repeatedly with one teammate yields higher chemistry & style-tailored team moves than another', () => {
    gameState.recruitWrestlerWithCondition('kaito', { initialLoyalty: 85 });
    gameState.recruitWrestlerWithCondition('bruno', { initialLoyalty: 85 });

    // Even with 85 loyalty, neither has chemistry yet -> 0 unlocked team moves!
    expect(getUnlockedTeamMoves(gameState.data, 'rocco', 'kaito').unlocked.length).toBe(0);
    expect(getUnlockedTeamMoves(gameState.data, 'rocco', 'bruno').unlocked.length).toBe(0);

    // Deliberately select Kaito as spotter and train + win tag matches together
    gameState.setSelectedSpotter('kaito');
    for (let i = 0; i < 4; i++) {
      gameState.applyHeavyBagResult('rocco', 22, 16, false);
    }
    const match = gameState.createRandomMatchForStable(gameState.data.rivalStables[0].id, 'tag');
    gameState.applyMatchVictory(match, {
      totalTurns: 5,
      totalMoves: 8,
      crowdHype: 65,
      remainingHpRatio: 0.8,
      participatedIds: ['rocco', 'kaito'],
    });

    const kaitoChem = getUnlockedTeamMoves(gameState.data, 'rocco', 'kaito');
    const brunoChem = getUnlockedTeamMoves(gameState.data, 'rocco', 'bruno');
    expect(kaitoChem.chemistry).toBeGreaterThan(brunoChem.chemistry);
    expect(kaitoChem.unlocked.length).toBeGreaterThanOrEqual(1);
    expect(brunoChem.unlocked.length).toBe(0);

    // Verify style-specific Tier 2 & Tier 3 moves differ between Powerhouse+HighFlyer (troy+kaito) vs two Submission specialists
    const secondSub = ALL_WRESTLER_LIST.find(
      (w) => w.id !== 'bruno' && (w.styles.includes('Submission') || w.styles.includes('Technician')) && !w.styles.includes('High Flyer')
    )!;
    const movesPH = getStylePairTeamMoves('troy', 'kaito');
    const movesSub = getStylePairTeamMoves('bruno', secondSub.id);
    expect(movesPH[1].name).toBe('Launchpad Missile Dropkick');
    expect(movesPH[2].name).toBe('Doomsday Launchpad Splash');
    expect(movesSub[1].name).toBe('Twin Joint-Breaker Trap');
    expect(movesSub[2].name).toBe('Stereo Dragon-Sleeper & Crab');
  });

  it('4. Defeating revenge target stable WITHOUT target participating keeps promise outstanding; beating target fulfills it', () => {
    const rivalStable = gameState.data.rivalStables[0];
    const targetId = rivalStable.memberIds[0];
    const otherMemberId = rivalStable.memberIds[1];

    gameState.recruitWrestlerWithCondition('troy', {
      revengePact: {
        targetStableId: rivalStable.id,
        targetStableName: rivalStable.name,
        targetWrestlerId: targetId,
        targetWrestlerName: 'Target Rival',
        matchesLeft: 3,
      },
    });

    // Beat rival stable in a 1v1 against a DIFFERENT member (targetId NOT present)
    const nonTargetMatch = gameState.createMatchAgainstWrestler(otherMemberId, rivalStable.id, {
      forcedFormat: '1v1',
    });
    nonTargetMatch.rivals = nonTargetMatch.rivals.filter((r) => r.id !== targetId);
    gameState.applyMatchVictory(nonTargetMatch, {
      totalTurns: 4,
      totalMoves: 6,
      crowdHype: 50,
      remainingHpRatio: 0.9,
      participatedIds: ['rocco'],
    });

    // Promise MUST still be outstanding!
    const troy = gameState.getWrestler('troy')!;
    expect(troy.promises.length).toBe(1);
    expect(troy.promises[0].matchesLeft).toBe(2);

    // Now beat a match where targetId ACTUALLY participates
    const targetMatch = gameState.createMatchAgainstWrestler(targetId, rivalStable.id, {
      forcedFormat: '1v1',
    });
    gameState.applyMatchVictory(targetMatch, {
      totalTurns: 4,
      totalMoves: 6,
      crowdHype: 60,
      remainingHpRatio: 0.85,
      participatedIds: ['rocco'],
    });

    expect(troy.promises.length).toBe(0);
    expect(troy.revengePact).toBeNull();
  });

  it('5. Two rival stables compete via lightweight wrestling simulation with real individual consequences', () => {
    const res = simulateRivalStableMatch(gameState.data);
    expect(res).not.toBeNull();
    const winnerId = res!.winnerParticipantIds[0];
    const loserId = res!.loserParticipantIds[0];
    const winnerW = gameState.getWrestler(winnerId)!;
    const loserW = gameState.getWrestler(loserId)!;

    expect(winnerW.wins).toBeGreaterThanOrEqual(1);
    expect(winnerW.xp + (winnerW.level - 1) * 65).toBeGreaterThan(0);
    expect(loserW.losses).toBeGreaterThanOrEqual(1);
    expect(getRelationshipReadonly(gameState.data, winnerId, loserId)).not.toBeNull();
  });

  it('6. NPC can simultaneously have high Face and high Heel meters and make morality-based decisions', () => {
    const npcId = 'bruno';
    adjustWrestlerMorality(gameState.data, npcId, 65, 58);
    const bruno = gameState.getWrestler(npcId)!;
    expect(bruno.faceMeter).toBe(65);
    expect(bruno.heelMeter).toBe(58);

    // Pure babyface refuses unprovoked attack
    const pureFaceId = 'kaito';
    adjustWrestlerMorality(gameState.data, pureFaceId, 55, 0);
    const decision = evaluateNpcDecision(gameState.getWrestler(pureFaceId)!, 'join_unprovoked_attack');
    expect(decision.willing).toBe(false);
  });

  it('7 & 8. Rival/stablemate can be jailed, blocked from training & ordinary matches, released, and encountered again', () => {
    const mateId = 'troy';
    gameState.recruitWrestlerWithCondition(mateId, { initialLoyalty: 70 });

    // Jail Troy with Fibonacci Offense #1 -> 3 minutes
    const sentence = imprisonWrestler(gameState.data, mateId, 'Assault');
    expect(sentence).not.toBeNull();
    expect(sentence!.baseMinutes).toBe(3);
    expect(gameState.isWrestlerJailed(mateId)).toBe(true);

    // Cannot train or spot while jailed
    const trainRes = gameState.applyHeavyBagResult(mateId, 20, 16, false);
    expect(trainRes.passed).toBe(false);
    expect(trainRes.statText).toContain('JAIL');
    const spotBreakdown = computeSpotterBreakdown(gameState.data, 'rocco', 'heavy_bag', mateId);
    expect(spotBreakdown.spotterId).toBeNull();

    // Excluded from active match roster while jailed
    expect(gameState.getActiveRoster().some((w) => w.id === mateId)).toBe(false);

    // Tick sentence to completion -> automatically released back into the world!
    const released = tickAllJailSentences(gameState.data, sentence!.totalSeconds + 5);
    expect(released.length).toBeGreaterThanOrEqual(1);
    expect(gameState.isWrestlerJailed(mateId)).toBe(false);
    expect(gameState.getActiveRoster().some((w) => w.id === mateId)).toBe(true);

    // Rival wrestler jailed & released keeps progression
    const rivalId = gameState.data.rivalStables[0].memberIds[0];
    imprisonWrestler(gameState.data, rivalId, 'Riot');
    expect(gameState.isWrestlerJailed(rivalId)).toBe(true);
    releaseWrestlerFromJail(gameState.data, rivalId, 'streets');
    expect(gameState.isWrestlerJailed(rivalId)).toBe(false);
    expect(gameState.getWrestler(rivalId)!.criminalRecord.totalArrests).toBeGreaterThanOrEqual(1);
  });

  it('9. Physical championship follows its actual holder across stable change / betrayal', () => {
    const holderId = 'troy';
    gameState.recruitWrestlerWithCondition(holderId, { initialLoyalty: 30 });
    awardChampionship(
      gameState.data,
      'singles',
      [holderId],
      gameState.data.stableName,
      'Titan Dome Stadium',
      'Pinfall'
    );

    expect(isWrestlerBeltHolder(gameState.data, holderId)).toBe(true);
    expect(gameState.data.titles.singles).toBe(true);

    // Troy betrays player and forms a rival stable -> Singles belt MUST follow Troy!
    const dc = gameState.createDoubleCrossMatch(holderId);
    gameState.applyMatchDefeat(dc);

    expect(gameState.data.titles.singles).toBe(false);
    expect(isWrestlerBeltHolder(gameState.data, holderId)).toBe(true);
    const holderInfo = gameState.getTitleHolder('singles');
    expect(holderInfo.isPlayer).toBe(false);
    expect(holderInfo.holderIds).toEqual([holderId]);
    expect(holderInfo.stable?.memberIds.includes(holderId)).toBe(true);
  });

  it('10 & 11. Choosing sides in internal dispute produces distinct persistent relationship outcomes', () => {
    gameState.recruitWrestlerWithCondition('troy', { initialLoyalty: 60 });
    gameState.recruitWrestlerWithCondition('kaito', { initialLoyalty: 60 });

    gameState.resolveInfighting('troy', 'kaito', 'side_a');
    const relTroy = getRelationshipReadonly(gameState.data, 'rocco', 'troy')!;
    const relKaito = getRelationshipReadonly(gameState.data, 'rocco', 'kaito')!;
    expect(relTroy.affinity).toBeGreaterThan(0);
    expect(relKaito.affinity).toBeLessThan(0);
    expect(gameState.getWrestler('troy')!.loyalty).toBeGreaterThan(gameState.getWrestler('kaito')!.loyalty);

    // Expelling Kaito preserves Kaito's persistent record in the world!
    gameState.resolveInfighting('troy', 'kaito', 'expel_b');
    expect(gameState.data.rosterIds.includes('kaito')).toBe(false);
    expect(gameState.getWrestler('kaito')).toBeDefined();
    expect(gameState.getWrestler('kaito')!.stableId).toBeNull();
  });

  it('12. Every location-specific match has distinct areaMatchType and mechanics metadata', () => {
    const opp = ALL_WRESTLER_LIST[10].id;
    const street = gameState.createAreaMatch('street_fight', opp);
    const grocery = gameState.createAreaMatch('supermarket_brawl', opp);
    const bank = gameState.createAreaMatch('vault_heist', opp);
    const jail = gameState.createAreaMatch('cellblock_brawl', opp);

    expect(new Set([street.areaMatchType, grocery.areaMatchType, bank.areaMatchType, jail.areaMatchType]).size).toBe(4);
    expect(bank.rewardCash).toBeGreaterThan(grocery.rewardCash);
    // Bank vault victory raises wantedLevel
    const prevWanted = gameState.data.wantedLevel;
    gameState.applyMatchVictory(bank, {
      totalTurns: 3,
      totalMoves: 5,
      crowdHype: 50,
      remainingHpRatio: 0.8,
      participatedIds: ['rocco'],
    });
    expect(gameState.data.wantedLevel).toBeGreaterThan(prevWanted);
  });

  it('13. Save, close, reload (hydrate) preserves all 64 wrestlers, relationships, championships, and jail state', async () => {
    gameState.recruitWrestlerWithCondition('troy', { initialLoyalty: 65 });
    adjustWrestlerMorality(gameState.data, 'troy', 44, 52);
    gameState.setSelectedSpotter('troy');
    gameState.applyHeavyBagResult('rocco', 22, 16, false);
    awardChampionship(gameState.data, 'singles', ['troy'], gameState.data.stableName, 'Titan Dome Stadium', 'Pinfall');
    imprisonWrestler(gameState.data, 'bruno', 'Test Offense');

    await gameState.saveNow();

    // Simulate fresh cold boot
    gameState.data = createDefaultSave('rocco', 'FRESH');
    const loaded = await gameState.hydrate();
    expect(loaded).toBe(true);
    expect(Object.keys(gameState.data.wrestlers).length).toBe(64);
    expect(gameState.getWrestler('troy')!.faceMeter).toBe(44);
    expect(gameState.getWrestler('troy')!.heelMeter).toBe(52);
    expect(getRelationshipReadonly(gameState.data, 'rocco', 'troy')!.chemistry).toBeGreaterThan(0);
    expect(gameState.data.championships.singles.holderIds).toEqual(['troy']);
    expect(gameState.isWrestlerJailed('bruno')).toBe(true);
  });
});
