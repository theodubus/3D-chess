import { SQUARES } from 'chess.js';
import { type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import opera from '../game/examples/opera.pgn?raw';
import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { STEP_SECONDS } from '../game/steps';
import { squareCenter } from './board';
import { diveFor, handTurn } from './mannequin';
import { asidePlace, createPieces } from './pieces';
import type { Posture } from './player';
import { BACK, type RiggedPlayer, isSkinned, loadRiggedPlayer } from './rigged-player';
import { HOLDS, REST, SeatedPlay, gripOf } from './seated-play';
import { TABLE } from './table';

const SEAT_TOP = 0.4425;

/** Où three.js place cet os : la mesure ne passe pas par les calculs du joueur. */
function placeOf(player: Object3D, name: string): Vector3 {
  const bone = player.getObjectByName(`DEF-${name}`);
  if (!bone) throw new Error(`os absent : ${name}`);
  return bone.getWorldPosition(new Vector3());
}

/** Le milieu entre le bout du pouce et celui de l'index. */
function pinchOf(player: Object3D): Vector3 {
  return placeOf(player, 'thumb03R-tip').lerp(placeOf(player, 'f_index03R-tip'), 0.5);
}

function holding(grip: Vector3): Posture {
  return { grip, flat: 0, open: 0, held: 0.008, gaze: grip };
}

const RESTING: Posture = { grip: REST, flat: 1, open: 0.3, held: 0.008, gaze: new Vector3() };

/** Chaque point de la peau, là où le squelette l'a menée, avec l'os qui la mène le plus. */
function skin(player: RiggedPlayer, seen: (at: Vector3, bone: string) => void): void {
  player.updateMatrixWorld(true);
  player.traverse((part) => {
    if (!isSkinned(part)) return;
    const { position, skinIndex, skinWeight } = part.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) throw new Error('maille sans squelette');
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const weights = [0, 1, 2, 3].map((slot) => skinWeight.getComponent(vertex, slot));
      const heaviest = weights.indexOf(Math.max(...weights));
      const bone = part.skeleton.bones[skinIndex.getComponent(vertex, heaviest)];
      const at = part.getVertexPosition(vertex, new Vector3()).applyMatrix4(part.matrixWorld);
      seen(at, bone?.name ?? '');
    }
  });
}

describe('RiggedPlayer', () => {
  it('tient chaque pièce blanche de l’Opéra, à chaque pas, sans étirer un os', async () => {
    const player = await loadRiggedPlayer();
    const game = readPgn(opera);
    const play = new SeatedPlay(createPieces(game.start), player);
    const playback = new Playback(play, game);
    let held = 0;
    let stretched = 0;
    let away = 0;
    let furthest = 0;
    const moved = new Set<number>();
    playback.play();
    while (playback.moving) {
      playback.advance(STEP_SECONDS);
      player.updateMatrixWorld(true);
      const elbow = placeOf(player, 'forearmR');
      stretched = Math.max(
        stretched,
        Math.abs(elbow.distanceTo(placeOf(player, 'upper_armR')) - player.arm[0]),
        Math.abs(elbow.distanceTo(placeOf(player, 'handR')) - player.arm[1]),
      );
      furthest = Math.max(furthest, play.pose.lean);
      if (!play.holding) continue;
      held += 1;
      moved.add(playback.ply?.number ?? 0);
      away = Math.max(away, pinchOf(player).distanceTo(gripOf(play.holding)));
    }

    expect(player.arm.map((length) => length.toFixed(3))).toEqual(['0.274', '0.273']);
    expect(moved.size).toBe(17);
    expect(held).toBeGreaterThan(2000);
    expect(stretched).toBeLessThan(1e-9);
    expect(away).toBeLessThan(1e-9);
    expect(furthest).toBeLessThan(BACK.most);
  });

  it('garde les coudes devant le dos, au repos comme pendant l’Opéra, et aucun ne saute', async () => {
    const player = await loadRiggedPlayer();
    const game = readPgn(opera);
    const playback = new Playback(new SeatedPlay(createPieces(game.start), player), game);
    const furthest = { shoulder: -Infinity, back: -Infinity };
    let jump = 0;
    let before: Vector3[] = [];
    const look = () => {
      player.updateMatrixWorld(true);
      const back = placeOf(player, 'spine003');
      const elbows = ['R', 'L'].map((side) => {
        const elbow = placeOf(player, `forearm${side}`);
        const shoulder = placeOf(player, `upper_arm${side}`);
        furthest.shoulder = Math.max(furthest.shoulder, elbow.z - shoulder.z);
        furthest.back = Math.max(furthest.back, elbow.z - back.z);
        return elbow;
      });
      before.forEach((last, index) => {
        jump = Math.max(jump, last.distanceTo(elbows[index] ?? last));
      });
      before = elbows;
    };
    look();
    playback.play();
    while (playback.moving) {
      playback.advance(STEP_SECONDS);
      look();
    }

    // Le joueur regarde vers les z négatifs : derrière lui, z grandit.
    expect(furthest.shoulder).toBeLessThan(0.02);
    expect(furthest.back).toBeLessThan(0);
    expect(jump).toBeLessThan(0.0065);
  });

  it('atteint toutes les cases avec toutes les pièces, et presque toutes leurs places sur la table', async () => {
    const player = await loadRiggedPlayer();
    const missed: string[] = [];
    const reaches = (name: string, at: Vector3, height: number) => {
      const grip = at.clone().setY(TABLE.height + at.y + height);
      const pose = player.pose(holding(grip));
      if (pose.grip.distanceTo(grip) > 1e-6) missed.push(name);
    };
    for (const [type, { height }] of Object.entries(HOLDS)) {
      for (const square of SQUARES) reaches(`${type} ${square}`, squareCenter(square), height);
    }
    for (let place = 0; place < 12; place += 1) {
      reaches(`noire ${String(place)}`, asidePlace('b', place), HOLDS.p.height);
      reaches(`blanche ${String(place)}`, asidePlace('w', place), HOLDS.p.height);
    }

    // Une de moins que le mannequin, au bout de la rangée des blanches prises, au fond à gauche.
    expect(missed).toEqual([4, 5, 9, 10, 11].map((place) => `blanche ${String(place)}`));
  });

  it('est assis sur la chaise, les pieds au sol, et ne traverse jamais la table', async () => {
    const player = await loadRiggedPlayer();
    let feet = Infinity;
    let seat = Infinity;
    const through = new Set<string>();
    const cross = ({ x, y, z }: Vector3, name: string) => {
      const inside = Math.abs(x) < TABLE.width / 2 && Math.abs(z) < TABLE.depth / 2;
      const within = y < TABLE.height && y > TABLE.height - TABLE.topThickness;
      if (inside && within) through.add(name);
    };
    player.pose(RESTING);
    skin(player, (at, bone) => {
      const { y } = at;
      cross(at, `repos ${bone}`);
      feet = Math.min(feet, y);
      if (/hips|thigh/.test(bone)) seat = Math.min(seat, y);
    });
    expect(Math.abs(feet)).toBeLessThan(0.002);
    expect(Math.abs(seat - SEAT_TOP)).toBeLessThan(0.002);

    for (const square of SQUARES) {
      const grip = squareCenter(square);
      player.pose(holding(grip.setY(grip.y + TABLE.height + HOLDS.p.height)));
      skin(player, (at, bone) => {
        cross(at, `${square} ${bone}`);
      });
    }
    expect([...through]).toEqual([]);
  });

  it('pince à hauteur égale, la main tournée comme celle du mannequin', async () => {
    const player = await loadRiggedPlayer();
    const grip = new Vector3(0.05, 0.8, 0.1);
    for (const flat of [0, 1]) {
      player.pose({ ...holding(grip), flat });
      player.updateMatrixWorld(true);
      const thumb = placeOf(player, 'thumb03R-tip');
      expect(placeOf(player, 'f_index03R-tip').y).toBeCloseTo(thumb.y, 3);
      const hand = player.getObjectByName('DEF-handR');
      const along = hand?.getWorldDirection(new Vector3());
      const palm = new Vector3(-1, 0, 0).applyQuaternion(handTurn(grip, flat, 1));
      expect(along?.distanceTo(palm)).toBeLessThan(1e-6);
      const knuckles = placeOf(player, 'f_middle01R').sub(placeOf(player, 'handR')).normalize();
      expect(Math.asin(-knuckles.y)).toBeCloseTo(diveFor(flat), 1);
    }
  });

  it('prend la même pose pour la même posture, d’où qu’il vienne', async () => {
    const player = await loadRiggedPlayer();
    const turns = () => {
      const all: number[] = [];
      player.traverse(({ quaternion }) => all.push(...quaternion.toArray()));
      return all;
    };
    player.pose(RESTING);
    const before = turns();
    player.pose(holding(new Vector3(-0.19, 0.8, -0.19)));
    expect(turns()).not.toEqual(before);
    player.pose(RESTING);
    expect(turns()).toEqual(before);
  });
});
