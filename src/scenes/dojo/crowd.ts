// Who is in the room: placing them, their labels and where they wander.
import { addShadow, solesY } from '../shadow';
import Phaser from 'phaser';
import { CELL_PEN, CELL_STAND_Y, JAIL_CELLS, ROOM_FLOORS } from '../../data/rooms';
import { ALL_WRESTLER_LIST, civilianName, WRESTLER_TEMPLATES } from '../../data/roster';
import { ensureWrestlerTexture, whenWrestlerTextureReady, WRESTLER_SPRITE_UNIT } from '../../systems/characterRenderer';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import { arenaLineup } from '../../systems/storyRivals';
import { dressedAsFan } from '../../systems/paperDoll';
import { type RovingWrestlerEntity, WORLD_W, WORLD_H, NAME_TAG_RANGE } from './types';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type CrowdDojo = Pick<
  DojoScene,
  | 'add'
  | 'beltSprite'
  | 'currentRoom'
  | 'groundWeapons'
  | 'hoveredWrestlerId'
  | 'people'
  | 'phaserScene'
  | 'player'
  | 'refreshNpcBadges'
  | 'refreshRovingLabels'
  | 'rovingWrestlers'
>;

/**
 * Spawns unique modular wrestlers / fans / inmates + ROAMING STABLEMATES appropriate for the current room!
 */
export function rebuildDojoScouts(dojo: CrowdDojo): void {
  dojo.rovingWrestlers.forEach((r) => {
    r.sprite.destroy();
    r.shadow.destroy();
    r.label.destroy();
    r.hpBarBg.destroy();
    r.hpBarFill.destroy();
  });
  dojo.rovingWrestlers = [];
  dojo.hoveredWrestlerId = null;
  // Behind the title card nobody is playing yet; do not load a whole cast only for New Game to replace it.
  if (gameState.screen === 'title') return;

  const rankings = gameState.getRankings();
  const usedIds = new Set<string>(gameState.data.rosterIds);
  const entries: Array<{
    wrestlerId: string;
    stableId: string | null;
    isAlly?: boolean;
    isFan?: boolean;
    isJailed?: boolean;
    fixedPos?: { x: number; y: number };
  }> = [];

  // 1. Spawn ROAMING STABLEMATES (active non-captain teammates follow you around every room!)
  const activeAllies = gameState.getActiveRoster().slice(1);
  activeAllies.forEach((ally, aIdx) => {
    const px = dojo.player?.x ?? 480;
    const py = dojo.player?.y ?? 460;
    entries.push({
      wrestlerId: ally.id,
      stableId: 'player',
      isAlly: true,
      fixedPos: {
        x: Phaser.Math.Clamp(px + (aIdx % 2 === 0 ? -72 : 72) * (1 + Math.floor(aIdx / 2) * 0.5), 72, WORLD_W - 72),
        y: Phaser.Math.Clamp(py + 20 + aIdx * 10, ROOM_FLOORS[dojo.currentRoom].minY + 20, WORLD_H - 55),
      },
    });
  });

  if (dojo.currentRoom === 'dojo') {
    for (const st of gameState.data.rivalStables.slice(0, 3)) {
      const leadId = st.memberIds.find((id) => !usedIds.has(id)) ?? st.memberIds[0];
      if (leadId && WRESTLER_TEMPLATES[leadId]) {
        usedIds.add(leadId);
        entries.push({ wrestlerId: leadId, stableId: st.id });
      }
    }
    for (const scoutId of gameState.data.dojoScoutIds.slice(0, 3)) {
      if (!usedIds.has(scoutId) && WRESTLER_TEMPLATES[scoutId]) {
        usedIds.add(scoutId);
        entries.push({ wrestlerId: scoutId, stableId: null });
      }
    }
  } else if (dojo.currentRoom === 'arena') {
    for (const e of arenaLineup(gameState.data, usedIds, (id) => gameState.isWrestlerJailed(id))) {
      usedIds.add(e.wrestlerId);
      entries.push(e);
    }
  } else if (dojo.currentRoom === 'jail') {
    const cellXs = JAIL_CELLS.xs;
    if (gameState.data.inJail && gameState.data.jailSentence) {
      const cmId = gameState.data.jailSentence.cellmateId;
      if (WRESTLER_TEMPLATES[cmId]) {
        usedIds.add(cmId);
        entries.push({
          wrestlerId: cmId,
          stableId: null,
          isJailed: true,
          fixedPos: { x: CELL_PEN.minX + 15, y: CELL_STAND_Y },
        });
      }
      const otherOccupants = [...(gameState.data.jailedRosterIds ?? []), ...gameState.data.jailedWrestlerIds]
        .filter((id) => id !== cmId && !usedIds.has(id))
        .slice(0, 2);
      const sideCells = [cellXs[0], cellXs[2]];
      otherOccupants.forEach((jid, idx) => {
        if (WRESTLER_TEMPLATES[jid]) {
          usedIds.add(jid);
          entries.push({
            wrestlerId: jid,
            stableId: null,
            isJailed: true,
            fixedPos: { x: sideCells[idx], y: CELL_STAND_Y },
          });
        }
      });
    } else {
      const cellOccupants = [...(gameState.data.jailedRosterIds ?? []), ...gameState.data.jailedWrestlerIds].slice(
        0,
        3
      );
      cellOccupants.forEach((jid, idx) => {
        if (WRESTLER_TEMPLATES[jid]) {
          usedIds.add(jid);
          entries.push({
            wrestlerId: jid,
            stableId: null,
            isJailed: true,
            fixedPos: { x: cellXs[idx], y: CELL_STAND_Y },
          });
        }
      });
    }
    const extra = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id)).slice(18, 20);
    extra.forEach((w) => entries.push({ wrestlerId: w.id, stableId: null }));
  } else if (dojo.currentRoom === 'streets') {
    const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
    pool.slice(8, 13).forEach((w, idx) => {
      entries.push({ wrestlerId: w.id, stableId: null, isFan: idx < 3 });
    });
  } else if (dojo.currentRoom === 'bank') {
    const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
    pool.slice(24, 28).forEach((w) => {
      entries.push({ wrestlerId: w.id, stableId: null });
    });
  } else if (dojo.currentRoom === 'grocery') {
    const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
    pool.slice(34, 39).forEach((w) => {
      entries.push({ wrestlerId: w.id, stableId: null });
    });
  }

  const spawnSpots = [
    { x: 220, y: 410 },
    { x: 740, y: 410 },
    { x: 480, y: 465 },
    { x: 205, y: 530 },
    { x: 755, y: 530 },
    { x: 350, y: 545 },
  ];
  // A man in the hospital is not out on the town
  const about = entries.filter((e) => !inHospital(gameState.data, e.wrestlerId));
  about.forEach((entry, idx) => {
    const tpl = WRESTLER_TEMPLATES[entry.wrestlerId];
    if (!tpl) return;
    const hasBelt = gameState.isWrestlerChampion(entry.wrestlerId);
    // A heckling fan is dressed off the street, not in trunks
    const civvies = entry.isFan || dojo.currentRoom === 'bank' || dojo.currentRoom === 'grocery';
    const offDuty = civvies && !entry.isAlly;
    const spriteKey = offDuty ? `${tpl.spriteKey}_fan` : tpl.spriteKey;
    ensureWrestlerTexture(
      dojo.phaserScene,
      spriteKey,
      offDuty ? dressedAsFan(tpl.appearance) : gameState.inStableGear(tpl.id, tpl.appearance),
      undefined,
      true,
      hasBelt
    );

    const pos = entry.fixedPos ?? spawnSpots[idx % spawnSpots.length];
    const baseScale =
      Phaser.Math.Clamp(0.82 * (tpl.heightScale ?? 1.0), 0.7, 1.02) * WRESTLER_SPRITE_UNIT * dojo.people;

    const shadow = addShadow(dojo.phaserScene, pos.x, pos.y)
      .setDisplaySize(56 * dojo.people, 17 * dojo.people)
      .setDepth(pos.y - 1)
      .setVisible(false);
    const sprite = dojo.add
      .sprite(pos.x, pos.y, spriteKey, 0)
      .setOrigin(0.5, 1)
      .setScale(baseScale)
      .setDepth(entry.isJailed ? 210 : pos.y)
      .setVisible(false);
    shadow.setY(solesY(sprite, pos.y));
    sprite.setFlipX(pos.x >= WORLD_W / 2);

    sprite.on('pointerover', () => {
      dojo.hoveredWrestlerId = entry.wrestlerId;
      updateNameplateVisibility(dojo);
    });
    sprite.on('pointerout', () => {
      if (dojo.hoveredWrestlerId === entry.wrestlerId) {
        dojo.hoveredWrestlerId = null;
        updateNameplateVisibility(dojo);
      }
    });

    const st =
      entry.stableId && !entry.isAlly ? gameState.data.rivalStables.find((s) => s.id === entry.stableId) : null;
    const rank = st ? (rankings.find((x) => x.id === st.id)?.rank ?? 1) : 0;

    let labelText = `${tpl.name.toUpperCase()}\nFREE AGENT`;
    let bgCol = '#132a6be8';
    if (entry.isAlly) {
      labelText = `★ ${tpl.name.toUpperCase()}\nSTABLEMATE`;
      bgCol = '#0f5132e8';
    } else if (entry.isJailed) {
      const isLockedAlly = gameState.isWrestlerJailed(entry.wrestlerId);
      labelText = isLockedAlly
        ? `★ ${tpl.name.toUpperCase()} ★\nSTABLEMATE! BAIL OR RIOT`
        : `${tpl.name.toUpperCase()}\nINMATE • BAIL OR RIOT`;
      bgCol = isLockedAlly ? '#b91c1ce8' : '#7c2d12e8';
    } else if (entry.isFan) {
      labelText = `${civilianName(tpl.id).toUpperCase()}\nLOUDMOUTH FAN`;
      bgCol = '#b45309e8';
    } else if (st) {
      labelText = `${tpl.name.toUpperCase()}\nRK ${rank} ${st.name}${hasBelt ? ' ★CHAMP' : ''}`;
      bgCol = '#8b1620e8';
    } else if (dojo.currentRoom === 'bank') {
      labelText = `${civilianName(tpl.id).toUpperCase()}\nBANK PATRON`;
      bgCol = '#1e3a5fe8';
    } else if (dojo.currentRoom === 'grocery') {
      labelText = `${civilianName(tpl.id).toUpperCase()}\nSHOPPER`;
      bgCol = '#14532de8';
    }

    const label = dojo.add
      .text(pos.x, pos.y - 124 * dojo.people, labelText, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        align: 'center',
        color: '#ffffff',
        backgroundColor: bgCol,
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(905)
      .setVisible(false);

    const hpBarBg = dojo.add
      .rectangle(pos.x, pos.y - 90 * dojo.people, 42, 7, 0x090b16, 0.85)
      .setVisible(false)
      .setDepth(904);
    const hpBarFill = dojo.add
      .rectangle(pos.x - 20, pos.y - 90 * dojo.people, 40, 5, 0xffd447, 1)
      .setOrigin(0, 0.5)
      .setVisible(false)
      .setDepth(905);

    const savedAlly = entry.isAlly ? gameState.getWrestler(entry.wrestlerId) : undefined;
    const maxHp = savedAlly ? savedAlly.maxHp : Math.round(tpl.baseStats.maxHp * 0.72);
    const wp = pickRovingWaypoint(dojo);
    const entity: RovingWrestlerEntity = {
      wrestlerId: entry.wrestlerId,
      stableId: entry.stableId,
      isAlly: entry.isAlly,
      isFan: entry.isFan,
      isJailed: entry.isJailed,
      ready: false,
      sprite,
      shadow,
      label,
      hpBarBg,
      hpBarFill,
      baseScale,
      hp: maxHp,
      maxHp,
      hostileTo: null,
      recoverIn: 0,
      heldWeaponId: gameState.getWrestler(entry.wrestlerId)?.equippedWeaponId ?? null,
      attackCooldown: 0.4,
      stunTimer: 0,
      bracedFor: 0,
      swingFor: 0,
      owes: 0,
      knockedOut: false,
      targetX: entry.fixedPos ? pos.x : wp.x,
      targetY: entry.fixedPos ? pos.y : wp.y,
      speed: entry.isJailed ? 0 : entry.isAlly ? 165 : 68 + (idx % 3) * 12,
      pauseTimer: 0.3 + idx * 0.35,
      walkPhase: idx * 1.1,
    };
    dojo.rovingWrestlers.push(entity);
    whenWrestlerTextureReady(spriteKey, () => {
      if (!sprite.active || !shadow.active) return;
      entity.ready = true;
      sprite.setVisible(true).setInteractive({ useHandCursor: true });
      shadow.setVisible(true);
      updateNameplateVisibility(dojo);
    });
  });

  dojo.refreshNpcBadges();
}

export function updateNameplateVisibility(dojo: CrowdDojo): void {
  const away = (r: RovingWrestlerEntity) =>
    dojo.player ? Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, r.sprite.x, r.sprite.y) : Infinity;
  const standing = dojo.rovingWrestlers.filter((r) => !r.knockedOut);
  const nearest = standing.filter((r) => away(r) < NAME_TAG_RANGE).sort((a, b) => away(a) - away(b))[0];
  for (const r of dojo.rovingWrestlers) {
    const shown = r.ready !== false && (r === nearest || r.hostileTo || r.wrestlerId === dojo.hoveredWrestlerId);
    r.label.setVisible(r.ready !== false && !r.knockedOut && Boolean(shown));
  }

  for (const gw of dojo.groundWeapons) {
    const dist = dojo.player ? Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, gw.x, gw.y) : 999;
    gw.label.setVisible(dist < 110);
  }
}

export function pickRovingWaypoint(dojo: CrowdDojo): { x: number; y: number } {
  const minY = Math.max(340, ROOM_FLOORS[dojo.currentRoom].minY + 15);
  const maxY = WORLD_H - 60;
  return {
    x: 86 + Math.random() * (WORLD_W - 172),
    y: minY + Math.random() * (maxY - minY),
  };
}

export function refreshRovingLabels(dojo: CrowdDojo): void {
  const rankings = gameState.getRankings();
  for (const r of dojo.rovingWrestlers) {
    if (r.isJailed || r.isFan || r.isAlly) continue;
    const tpl = WRESTLER_TEMPLATES[r.wrestlerId];
    if (!tpl) continue;
    const st = r.stableId ? gameState.data.rivalStables.find((s) => s.id === r.stableId) : null;
    if (st) {
      const rank = rankings.find((x) => x.id === st.id)?.rank ?? 1;
      const beltTag = st.titlesHeld.length > 0 ? ' ★CHAMP' : '';
      r.label.setText(`${tpl.name.toUpperCase()}\nRK ${rank} ${st.name}${beltTag}`);
    }
  }
}

export function refreshNpcBadges(dojo: CrowdDojo): void {
  if (dojo.beltSprite) {
    dojo.beltSprite.setVisible(gameState.data.champion);
  }
  dojo.refreshRovingLabels();
}
