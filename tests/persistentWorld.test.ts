import { beforeEach, describe, expect, it, vi } from 'vitest';
import { awardChampionship, isWrestlerBeltHolder } from '../src/systems/championships';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { applyPinSave, getRelationshipReadonly, getStylePairTeamMoves, getUnlockedTeamMoves } from '../src/systems/relationships';
import { computeSpotterBreakdown } from '../src/systems/trainingSystem';
import {
  adjustWrestlerMorality,
  evaluateNpcDecision,
  grantWrestlerXp,
  imprisonWrestler,
  pickCompetingAmbushCandidate,
  releaseWrestlerFromJail,
  simulateRivalStableMatch,
  tickAllJailSentences,
} from '../src/systems/worldSimulation';
import { ALL_WRESTLER_LIST, GROUND_WEAPON_USES } from '../src/data/roster';
import { getStyleEffectiveness } from '../src/data/styles';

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
    for (const id of ['troy', 'kaito', 'bruno']) {
      if (gameState.isWrestlerJailed(id)) releaseWrestlerFromJail(gameState.data, id, 'dojo');
    }
  });

  it('never books a wrestler you recruited for his old stable, even if he still shares its belt', () => {
    const stable = gameState.data.rivalStables[0];
    const free = ALL_WRESTLER_LIST.map((w) => w.id).filter(
      (id) => !gameState.data.rosterIds.includes(id) && !gameState.data.rivalStables.some((r) => r.memberIds.includes(id))
    );
    const team = free.slice(0, 5);
    stable.memberIds = [...team];
    for (const id of team) if (gameState.isWrestlerJailed(id)) releaseWrestlerFromJail(gameState.data, id, 'dojo');
    gameState.data.championships.trios.holderIds = team.slice(0, 3);
    expect(gameState.recruitWrestlerWithCondition(team[1])).toBe(true);

    const match = gameState.createTitleMatch('trios');
    expect(match).not.toBeNull();
    expect(match!.rivals.map((r) => r.id)).not.toContain(team[1]);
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
    const dcMatch = gameState.createDoubleCrossMatch(recruitId)!;
    expect(dcMatch).not.toBeNull();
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
    expect(rematch).not.toBeNull();
    const troyUnit = rematch!.rivals.find((r) => r.id === recruitId);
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
    // The world is random, so pick a stable that really has two men free
    const tagStable = gameState.data.rivalStables.find(
      (st) => st.memberIds.filter((id) => !gameState.isWrestlerJailed(id)).length >= 2
    )!;
    const match = gameState.createRandomMatchForStable(tagStable.id, 'tag')!;
    expect(match).not.toBeNull();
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
    })!;
    expect(nonTargetMatch).not.toBeNull();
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
    })!;
    expect(targetMatch).not.toBeNull();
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
    const dc = gameState.createDoubleCrossMatch(holderId)!;
    // Hold the background rival match still: Troy could fairly lose the belt in it straight away
    const world = vi.spyOn(gameState, 'simulateOverworldRivalClash' as any).mockImplementation(() => undefined as any);
    gameState.applyMatchDefeat(dc);
    expect(world).toHaveBeenCalled();
    world.mockRestore();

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

  it('14. Jailed rivals cannot fight: booking a jailed solo opponent or fully jailed stable is declined cleanly', () => {
    const rivalStable = gameState.data.rivalStables[0];
    const soloRivalId = rivalStable.memberIds[0];

    // Jail a solo opponent -> booking against them must return null with a clear error
    imprisonWrestler(gameState.data, soloRivalId, 'Backstage assault');
    const soloBooking = gameState.createMatchAgainstWrestler(soloRivalId, rivalStable.id, { forcedFormat: '1v1' });
    expect(soloBooking).toBeNull();
    expect(gameState.lastBookingError).toContain('Jail');

    // Jail ALL members of the rival stable -> booking the stable must return null (no fallback to jailed lineup!)
    for (const id of rivalStable.memberIds) {
      imprisonWrestler(gameState.data, id, 'Stable riot');
    }
    const stableBooking = gameState.createRandomMatchForStable(rivalStable.id, '1v1');
    expect(stableBooking).toBeNull();
    expect(gameState.lastBookingError).toContain('no eligible');
  });

  it('15. No duplicate competitors: forcing trios against 2 available wrestlers declines instead of repeating via modulo', () => {
    const stable = gameState.data.rivalStables[0];
    // Trim stable to only 2 distinct wrestlers
    stable.memberIds = stable.memberIds.slice(0, 2);
    expect(stable.memberIds.length).toBe(2);

    const triosBooking = gameState.createRandomMatchForStable(stable.id, 'trios');
    expect(triosBooking).toBeNull();
    expect(gameState.lastBookingError).toContain('distinct');

    const vsTriosBooking = gameState.createMatchAgainstWrestler(stable.memberIds[0], stable.id, { forcedFormat: 'trios' });
    expect(vsTriosBooking).toBeNull();

    // 2v2 tag against 2 distinct wrestlers succeeds with 2 distinct IDs
    const tagBooking = gameState.createRandomMatchForStable(stable.id, 'tag');
    expect(tagBooking).not.toBeNull();
    expect(new Set(tagBooking!.rivals.map((r) => r.id)).size).toBe(2);
  });

  it('16. Promises: non-revenge promises have creation paths and protect_teammate checks target participation/survival/rescue', () => {
    if (gameState.isWrestlerJailed('troy')) releaseWrestlerFromJail(gameState.data, 'troy', 'dojo');
    if (gameState.isWrestlerJailed('kaito')) releaseWrestlerFromJail(gameState.data, 'kaito', 'dojo');
    gameState.recruitWrestlerWithCondition('troy', { initialLoyalty: 70 });
    gameState.recruitWrestlerWithCondition('kaito', { initialLoyalty: 70 });

    // Creation paths for protect_teammate, jail_escape, recover_title, win_match_type
    const protectOffer = gameState.buildPromiseOffer('kaito', null, 'protect_teammate');
    const jailOffer = gameState.buildPromiseOffer('kaito', null, 'jail_escape');
    const titleOffer = gameState.buildPromiseOffer('kaito', null, 'recover_title');
    const stipOffer = gameState.buildPromiseOffer('kaito', null, 'win_match_type');
    expect(protectOffer.type).toBe('protect_teammate');
    expect(protectOffer.targetWrestlerId).toBe('troy');
    expect(jailOffer.type).toBe('jail_escape');
    expect(titleOffer.type).toBe('recover_title');
    expect(stipOffer.type).toBe('win_match_type');

    // Attach protect_teammate promise (protect Troy) to Kaito
    gameState.addPromiseToWrestler('kaito', protectOffer);
    const kaito = gameState.getWrestler('kaito')!;
    expect(kaito.promises.length).toBe(1);

    const match = gameState.createRandomMatchForStable(gameState.data.rivalStables[0].id, '1v1')!;
    expect(match).not.toBeNull();

    // 1) Generic solo win WITHOUT Troy participating MUST NOT satisfy protect_teammate!
    gameState.applyMatchVictory(match, {
      totalTurns: 3,
      totalMoves: 5,
      crowdHype: 50,
      remainingHpRatio: 0.9,
      participatedIds: ['rocco'],
      koPlayerIds: [],
      pinSavedIds: [],
    });
    expect(kaito.promises.length).toBe(1);
    expect(kaito.promises[0].matchesLeft).toBe(2);

    // 2) Win where Troy participated but was KO'd (and NOT pin-saved) MUST NOT satisfy protect_teammate!
    gameState.applyMatchVictory(match, {
      totalTurns: 4,
      totalMoves: 6,
      crowdHype: 55,
      remainingHpRatio: 0.6,
      participatedIds: ['rocco', 'troy'],
      koPlayerIds: ['troy'],
      pinSavedIds: [],
    });
    expect(kaito.promises.length).toBe(1);
    expect(kaito.promises[0].matchesLeft).toBe(1);

    // 3) Win where Troy participated and stayed standing fulfills protect_teammate!
    gameState.applyMatchVictory(match, {
      totalTurns: 4,
      totalMoves: 7,
      crowdHype: 65,
      remainingHpRatio: 0.85,
      participatedIds: ['rocco', 'troy'],
      koPlayerIds: [],
      pinSavedIds: [],
    });
    expect(kaito.promises.length).toBe(0);
  });

  it('17. Pin saves spend stamina and update chemistry/savesAndDefenses for the exact saving/pinned pair', () => {
    const rivalStable = gameState.data.rivalStables[0];
    const saverId = rivalStable.memberIds[0];
    const pinnedId = rivalStable.memberIds[1];
    const bystanderId = rivalStable.memberIds[2];

    const saver = { templateId: saverId, name: 'Saver', sta: 50 };
    const pinned = { templateId: pinnedId, name: 'Pinned' };

    expect(getRelationshipReadonly(gameState.data, saverId, pinnedId)).toBeNull();
    const ok = applyPinSave(gameState.data, saver, pinned);
    expect(ok).toBe(true);
    expect(saver.sta).toBe(35);

    const pairRel = getRelationshipReadonly(gameState.data, saverId, pinnedId)!;
    expect(pairRel).not.toBeNull();
    expect(pairRel.savesAndDefenses).toBe(1);
    expect(pairRel.chemistry).toBe(9);
    expect(pairRel.affinity).toBe(10);
    // Unrelated pair must NOT have been touched
    expect(getRelationshipReadonly(gameState.data, saverId, bystanderId)).toBeNull();
  });

  it('18. Weapon persistence: consuming an NPC or player weapon clears saved equippedWeaponId across save/reload', async () => {
    const npcId = gameState.data.rivalStables[0].memberIds[0];
    // NPC picks up ground weapon
    gameState.setWrestlerEquippedWeapon(npcId, 'steel_chair');
    expect(gameState.getWrestler(npcId)!.equippedWeaponId).toBe('steel_chair');

    // NPC consumes weapon in brawl -> clears saved equipment
    gameState.setWrestlerEquippedWeapon(npcId, null);
    expect(gameState.getWrestler(npcId)!.equippedWeaponId).toBeNull();

    // Player picks up a ground weapon and uses it until it breaks
    const pick = gameState.pickupGroundWeapon('trash_lid');
    expect(pick.ok).toBe(true);
    expect(gameState.getWrestler('rocco')!.equippedWeaponId).toBe('trash_lid');
    for (let n = 1; n < GROUND_WEAPON_USES; n++) gameState.consumeWeaponUse(pick.uid!);
    const used = gameState.consumeWeaponUse(pick.uid!);
    expect(used.broken).toBe(true);
    expect(gameState.getWrestler('rocco')!.equippedWeaponId).toBeNull();

    await gameState.saveNow();

    // Reload from storage -> both NPC and player inspector records must show null weapon!
    gameState.data = createDefaultSave('rocco', 'RELOADED');
    await gameState.hydrate();
    expect(gameState.getWrestler(npcId)!.equippedWeaponId).toBeNull();
    expect(gameState.getWrestler('rocco')!.equippedWeaponId).toBeNull();
  });

  it('19. Betrayal softlock: riot loss on ally last promise match excludes turncoat from arrest, and jailed turncoat/captain saves recover cleanly', async () => {
    // Sub-case A: Riot loss with one ally on that ally's last promise match
    expect(gameState.recruitWrestlerWithCondition('troy', { initialLoyalty: 60 })).toBe(true);
    const rivalStable = gameState.data.rivalStables[0];
    const targetId = rivalStable.memberIds[0];
    gameState.addPromiseToWrestler('troy', {
      type: 'revenge',
      targetStableId: rivalStable.id,
      targetStableName: rivalStable.name,
      targetWrestlerId: targetId,
      targetWrestlerName: 'Target',
      reason: 'Vendetta',
      criteriaText: 'Beat Target',
      matchesLeft: 1,
      failureConsequence: 'Betrayal',
    });

    const riot = gameState.createJailbreakRiot(gameState.data.jailedWrestlerIds[0], false);
    gameState.applyMatchDefeat(riot);

    // Troy became pendingDoubleCrossId and MUST NOT be arrested alongside captain!
    expect(gameState.data.pendingDoubleCrossId).toBe('troy');
    expect(gameState.isWrestlerJailed('troy')).toBe(false);
    // Captain IS jailed -> Double-Cross cannot be booked or opened yet
    expect(gameState.data.inJail).toBe(true);
    expect((gameState as any).canTriggerPendingDoubleCross?.()).toBe(false);
    expect(gameState.createDoubleCrossMatch('troy')).toBeNull();
    expect(gameState.lastBookingError).toBeTruthy();

    // Once captain is free, betrayal can trigger and booking succeeds
    releaseWrestlerFromJail(gameState.data, 'rocco', 'dojo');
    expect((gameState as any).canTriggerPendingDoubleCross?.()).toBe(true);
    const validDc = gameState.createDoubleCrossMatch('troy');
    expect(validDc).not.toBeNull();
    expect(validDc!.rivals.length).toBe(1);

    // Sub-case B: Loading a save whose pending turncoat is ALREADY jailed
    imprisonWrestler(gameState.data, 'troy', 'Legacy softlock arrest');
    await gameState.saveNow();

    gameState.data = createDefaultSave('rocco', 'RESCUE');
    await gameState.hydrate();
    expect(gameState.data.pendingDoubleCrossId).toBe('troy');
    expect(gameState.isWrestlerJailed('troy')).toBe(true);
    expect((gameState as any).canTriggerPendingDoubleCross?.()).toBe(false);
    expect(gameState.createDoubleCrossMatch('troy')).toBeNull();
    expect(gameState.lastBookingError).toBeTruthy();

    // Release turncoat -> now eligible again!
    releaseWrestlerFromJail(gameState.data, 'troy', 'dojo');
    expect((gameState as any).canTriggerPendingDoubleCross?.()).toBe(true);
    const rescuedDc = gameState.createDoubleCrossMatch('troy');
    expect(rescuedDc).not.toBeNull();
    expect(rescuedDc!.rivals.length).toBe(1);
  });

  it('20. Impossible promises: revenge blocks recruiting target, protect_teammate breaks on dismiss / voids on other exit, jail_escape fulfills on bail or riot win / voids on expiry', () => {
    // Not one of the three this test recruits: the pact would rightly block him
    const ownPicks = ['troy', 'kaito', 'bruno'];
    const rivalStable = gameState.data.rivalStables.find((st) => st.memberIds.some((id) => !ownPicks.includes(id)))!;
    const revengeTargetId = rivalStable.memberIds.find((id) => !ownPicks.includes(id))!;

    // 1) Revenge pact blocks recruiting target through every path without charging cash or items
    expect(gameState.recruitWrestlerWithCondition('troy', {
      revengePact: {
        targetStableId: rivalStable.id,
        targetStableName: rivalStable.name,
        targetWrestlerId: revengeTargetId,
        targetWrestlerName: 'Rival Target',
        matchesLeft: 3,
      },
    })).toBe(true);

    const cashBefore = gameState.data.cash;
    const shakesBefore = gameState.data.inventory.protein_shake;
    expect(gameState.canRecruit(revengeTargetId).ok).toBe(false);
    expect(gameState.recruitWrestler(revengeTargetId)).toBe(false);
    expect(gameState.recruitWrestlerWithCondition(revengeTargetId, { costCash: 50, consumeItem: 'protein_shake' })).toBe(false);
    expect(gameState.bailOutWrestler(revengeTargetId, 50).ok).toBe(false);
    expect(gameState.data.cash).toBe(cashBefore);
    expect(gameState.data.inventory.protein_shake).toBe(shakesBefore);

    // 2) protect_teammate: player dismiss breaks immediately; non-player exit voids with no penalty
    expect(gameState.recruitWrestlerWithCondition('kaito', { initialLoyalty: 75 })).toBe(true);
    expect(gameState.recruitWrestlerWithCondition('bruno', { initialLoyalty: 75 })).toBe(true);
    gameState.addPromiseToWrestler('kaito', {
      type: 'protect_teammate',
      targetWrestlerId: 'bruno',
      targetWrestlerName: 'Bruno',
      reason: 'Protect Bruno',
      criteriaText: 'Keep Bruno standing',
      matchesLeft: 3,
      failureConsequence: 'Betrayal',
    });
    const kaitoLoyaltyBeforeDismiss = gameState.getWrestler('kaito')!.loyalty;
    gameState.dismissWrestler('bruno', 'Player cut');
    expect(gameState.getWrestler('kaito')!.promises.length).toBe(0);
    expect(gameState.getWrestler('kaito')!.loyalty).toBeLessThan(kaitoLoyaltyBeforeDismiss);
    expect(gameState.data.pendingDoubleCrossId).toBe('kaito');
    expect(gameState.data.recentNews[0]).toMatch(/BROKEN|PROMISE/i);

    // Non-player departure (walkout) voids protect_teammate with no penalty
    gameState.data.pendingDoubleCrossId = null;
    expect(gameState.recruitWrestlerWithCondition('bruno', { initialLoyalty: 75 })).toBe(true);
    gameState.getWrestler('kaito')!.loyalty = 80;
    gameState.addPromiseToWrestler('kaito', {
      type: 'protect_teammate',
      targetWrestlerId: 'bruno',
      targetWrestlerName: 'Bruno',
      reason: 'Protect Bruno',
      criteriaText: 'Keep Bruno standing',
      matchesLeft: 3,
      failureConsequence: 'Betrayal',
    });
    (gameState as any).dismissWrestler('bruno', 'Walked out', { byPlayer: false });
    expect(gameState.getWrestler('kaito')!.promises.length).toBe(0);
    expect(gameState.getWrestler('kaito')!.loyalty).toBe(80);
    expect(gameState.data.pendingDoubleCrossId).toBeNull();
    expect(gameState.data.recentNews.some((n) => /VOID/i.test(n))).toBe(true);

    // 3) jail_escape: bail fulfills; sentence expiry voids; riot win fulfills (not void!)
    const inmateId = gameState.data.jailedWrestlerIds[0];
    imprisonWrestler(gameState.data, 'bruno', 'Test jail');
    // 3a) Bail fulfills
    gameState.getWrestler('kaito')!.loyalty = 60;
    gameState.addPromiseToWrestler('kaito', {
      type: 'jail_escape',
      targetWrestlerId: 'bruno',
      targetWrestlerName: 'Bruno',
      reason: 'Free Bruno',
      criteriaText: 'Free Bruno from jail',
      matchesLeft: 3,
      failureConsequence: 'Betrayal',
    });
    // Put Bruno back in roster as jailed stablemate to test bailOutStablemate
    if (!gameState.data.rosterIds.includes('bruno')) {
      gameState.data.rosterIds.push('bruno');
      gameState.data.jailedRosterIds.push('bruno');
    }
    expect(gameState.bailOutStablemate('bruno').ok).toBe(true);
    expect(gameState.getWrestler('kaito')!.promises.length).toBe(0);
    expect(gameState.getWrestler('kaito')!.loyalty).toBeGreaterThan(60);
    expect(gameState.data.recentNews.some((n) => /FULFILLED/i.test(n))).toBe(true);

    // 3b) Sentence expiry (other way) voids with no penalty
    const sent = imprisonWrestler(gameState.data, 'bruno', 'Test jail 2')!;
    gameState.getWrestler('kaito')!.loyalty = 70;
    gameState.addPromiseToWrestler('kaito', {
      type: 'jail_escape',
      targetWrestlerId: 'bruno',
      targetWrestlerName: 'Bruno',
      reason: 'Free Bruno',
      criteriaText: 'Free Bruno from jail',
      matchesLeft: 3,
      failureConsequence: 'Betrayal',
    });
    tickAllJailSentences(gameState.data, sent.totalSeconds + 5);
    expect(gameState.getWrestler('kaito')!.promises.length).toBe(0);
    expect(gameState.getWrestler('kaito')!.loyalty).toBe(70);
    expect(gameState.data.recentNews.some((n) => /VOID/i.test(n))).toBe(true);

    // 3c) Riot win fulfills jail_escape even though target is released before promise evaluation!
    imprisonWrestler(gameState.data, inmateId, 'Test riot');
    gameState.getWrestler('kaito')!.loyalty = 60;
    gameState.addPromiseToWrestler('kaito', {
      type: 'jail_escape',
      targetWrestlerId: inmateId,
      targetWrestlerName: 'Inmate',
      reason: 'Bust Inmate out',
      criteriaText: 'Win Jailbreak Riot for Inmate',
      matchesLeft: 3,
      failureConsequence: 'Betrayal',
    });
    const riotMatch = gameState.createJailbreakRiot(inmateId, false);
    const winRes = gameState.applyMatchVictory(riotMatch, {
      totalTurns: 3,
      totalMoves: 5,
      crowdHype: 60,
      remainingHpRatio: 0.85,
      participatedIds: ['rocco'],
    });
    expect(gameState.getWrestler('kaito')!.promises.length).toBe(0);
    expect(winRes.levelUps.some((l) => /FULFILLED/i.test(l))).toBe(true);
    expect(gameState.getWrestler('kaito')!.loyalty).toBeGreaterThanOrEqual(84);
  });

  it('21. Style chart: exact multipliers for Strong Style, Technician, and Brawler', () => {
    expect(getStyleEffectiveness(['Strong Style'], ['Powerhouse', 'Submission']).multiplier).toBe(4);
    expect(getStyleEffectiveness(['Technician'], ['Dirty Heel', 'High Flyer']).multiplier).toBe(0);
    expect(getStyleEffectiveness(['Brawler'], ['Supernatural', 'Giant']).multiplier).toBe(2);
  });

  it('22. Title defense variety: 100 bookings when player holds belt produce more than one challenger stable', () => {
    awardChampionship(
      gameState.data,
      'singles',
      ['rocco'],
      gameState.data.stableName,
      'Titan Dome Stadium',
      'Pinfall'
    );
    const seenStables = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const m = gameState.createTitleMatch('singles');
      expect(m).not.toBeNull();
      if (m?.rivalStableId) seenStables.add(m.rivalStableId);
    }
    expect(seenStables.size).toBeGreaterThan(1);
  });

  it('23. Ambush candidate selection skips jailed and in-match wrestlers and returns null when none are eligible', () => {
    const rivalStables = gameState.data.rivalStables;
    const activeStable = rivalStables[0];
    const otherStables = rivalStables.slice(1);
    const allOtherIds = otherStables.flatMap((s) => s.memberIds);
    const keepFreeId = allOtherIds[allOtherIds.length - 1];

    // Jail every competing stable member except the very last one
    for (const id of allOtherIds) {
      if (id !== keepFreeId) imprisonWrestler(gameState.data, id, 'Ambush test');
    }

    const picked = pickCompetingAmbushCandidate(
      rivalStables,
      activeStable.id,
      new Set(['rocco', ...activeStable.memberIds]),
      (id) => gameState.isWrestlerJailed(id)
    );
    expect(picked).not.toBeNull();
    expect(picked!.wrestlerId).toBe(keepFreeId);

    // If that last free wrestler is already in the match, return null (skip ambush, spend no protection charge)
    const skipped = pickCompetingAmbushCandidate(
      rivalStables,
      activeStable.id,
      new Set(['rocco', ...activeStable.memberIds, keepFreeId]),
      (id) => gameState.isWrestlerJailed(id)
    );
    expect(skipped).toBeNull();
  });
});
