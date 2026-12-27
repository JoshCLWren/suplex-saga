// Weapons on the map: lying about, picked up and swung.
import type { BodyBuild, OverworldRoomId } from '../../types';
import { MapManager } from '../managerOnMap';
import { GROUND_WEAPONS, WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { fightsAllowed } from '../../systems/brawl';
import { MapWeapon, swingFrame } from '../heldOnMap';
import { gameState } from '../../systems/gameState';
import { weaponLook, weaponScale } from '../../systems/weaponArt';
import type { RovingWrestlerEntity, GroundWeaponEntity } from './types';
import { showOverworldFloat } from './mapFight';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type MapWeaponsDojo = Pick<
  DojoScene,
  | 'activeInfighting'
  | 'add'
  | 'balloon'
  | 'cameras'
  | 'celebrateEffect'
  | 'currentRoom'
  | 'encounterCooldown'
  | 'fit'
  | 'game'
  | 'groundWeapons'
  | 'infightingTimer'
  | 'mapManager'
  | 'modalOpen'
  | 'moveTarget'
  | 'nearestTarget'
  | 'npcWeapons'
  | 'people'
  | 'phaserScene'
  | 'player'
  | 'playerAttackAnimTimer'
  | 'playerAttackCooldown'
  | 'playerDownFor'
  | 'playerHp'
  | 'playerMaxHp'
  | 'playerSwing'
  | 'playerWeapon'
  | 'rovingWrestlers'
  | 'switchRoom'
  | 'talkTargetId'
  | 'targetWrestlerId'
  | 'time'
  | 'tweens'
>;

export function spawnGroundWeapons(dojo: MapWeaponsDojo): void {
  dojo.groundWeapons.forEach((gw) => {
    gw.container.destroy();
    gw.label.destroy();
  });
  dojo.groundWeapons = [];

  const spotsByRoom: Record<OverworldRoomId, Array<{ x: number; y: number }>> = {
    dojo: [
      { x: 255, y: 455 },
      { x: 705, y: 455 },
    ],
    arena: [
      { x: 220, y: 425 },
      { x: 740, y: 425 },
      { x: 310, y: 535 },
    ],
    streets: [
      { x: 165, y: 345 },
      { x: 520, y: 470 },
      { x: 810, y: 355 },
    ],
    jail: [
      { x: 310, y: 490 },
      { x: 720, y: 430 },
    ],
    bank: [
      { x: 230, y: 370 },
      { x: 730, y: 370 },
    ],
    grocery: [
      { x: 330, y: 430 },
      { x: 675, y: 470 },
      { x: 820, y: 330 },
    ],
  };

  // the supermarket's weapons are its food; furniture on its floor made no sense (owner, December 26)
  if (!fightsAllowed(dojo.currentRoom) || dojo.currentRoom === 'grocery') return;
  const spots = spotsByRoom[dojo.currentRoom] ?? spotsByRoom.streets;
  spots.forEach((pt, idx) => {
    const def = GROUND_WEAPONS[(idx + Math.floor(Math.random() * GROUND_WEAPONS.length)) % GROUND_WEAPONS.length];
    const container = dojo.add.container(pt.x, pt.y).setDepth(pt.y - 2);
    const glow = dojo.add.ellipse(0, 2, 62, 20, 0xffd447, 0.25).setStrokeStyle(1.5, 0xffd447, 0.85);
    const art = dojo.add
      .image(0, -4, 'weapons', weaponLook(def.name).cell)
      .setScale(weaponScale(def.name, 112 * dojo.people))
      .setAngle(-12);
    container.add([glow, art]);

    const label = dojo.add
      .text(pt.x, pt.y + 26, def.name.toUpperCase(), {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd447',
        backgroundColor: '#0b1230d8',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(902)
      .setVisible(false);

    dojo.groundWeapons.push({
      id: `gw_${idx}_${Date.now()}`,
      weaponId: def.id,
      x: pt.x,
      y: pt.y,
      container,
      label,
    });
  });
}

export function pickupGroundWeaponEntity(dojo: MapWeaponsDojo, gw: GroundWeaponEntity): void {
  const res = gameState.pickupGroundWeapon(gw.weaponId);
  if (!res.ok || !res.def) return;
  sound.playSfx('sfx_menu_confirm');
  showOverworldFloat(dojo, gw.x, gw.y - 24, `PICKED UP ${res.def.name.toUpperCase()}!`, '#ffd447');
  gw.container.destroy();
  gw.label.destroy();
  dojo.groundWeapons = dojo.groundWeapons.filter((item) => item.id !== gw.id);
  dojo.game.events.emit('dojo-hud-refresh');
}

export function startNpcSwing(dojo: MapWeaponsDojo, r: RovingWrestlerEntity, name: string | null): void {
  npcWeapon(dojo, r).swinging = name;
}

export function npcWeapon(dojo: MapWeaponsDojo, r: RovingWrestlerEntity): { art: MapWeapon; swinging: string | null } {
  let held = dojo.npcWeapons.get(r);
  if (!held) {
    held = { art: new MapWeapon(dojo.phaserScene), swinging: null };
    dojo.npcWeapons.set(r, held);
  }
  return held;
}

export function buildOf(dojo: MapWeaponsDojo, wrestlerId: string): BodyBuild {
  return (WRESTLER_TEMPLATES[wrestlerId] ?? WRESTLER_TEMPLATES.rocco).appearance.build;
}

/** Puts every carried weapon in its owner's hand, and plays any swing that is under way. */
export function syncWeapons(dojo: MapWeaponsDojo): void {
  if (!dojo.player?.active) return;
  dojo.mapManager ??= new MapManager(dojo.phaserScene);
  // he does not follow a man into a cell
  dojo.mapManager.update(
    dojo.player,
    gameState.data.inJail ? null : gameState.data.activeManagerId,
    dojo.game.loop.delta
  );
  if (dojo.playerAttackAnimTimer <= 0) dojo.playerSwing = null;
  else if (dojo.playerSwing) dojo.player.setFrame(swingFrame(dojo.playerAttackAnimTimer));
  dojo.playerWeapon ??= new MapWeapon(dojo.phaserScene);
  const lead = gameState.getLeadWrestler().id;
  dojo.playerWeapon.update(
    dojo.player,
    buildOf(dojo, lead),
    dojo.playerSwing ?? gameState.getEquippedWeapon()?.def.name ?? null
  );

  for (const [r, held] of dojo.npcWeapons) {
    if (dojo.rovingWrestlers.includes(r)) continue;
    held.art.destroy();
    dojo.npcWeapons.delete(r);
  }
  for (const r of dojo.rovingWrestlers) {
    const held = npcWeapon(dojo, r);
    if (r.swingFor <= 0 || r.knockedOut) held.swinging = null;
    else if (held.swinging) r.sprite.setFrame(swingFrame(r.swingFor));
    const carried = r.heldWeaponId ? (WEAPON_CATALOG[r.heldWeaponId]?.name ?? null) : null;
    held.art.update(r.sprite, buildOf(dojo, r.wrestlerId), r.isJailed ? null : (held.swinging ?? carried));
  }
}
