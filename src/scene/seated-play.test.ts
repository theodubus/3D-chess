import { SQUARES } from 'chess.js';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import opera from '../game/examples/opera.pgn?raw';
import { positionAfter, readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import specialMoves from '../game/special-moves.pgn?raw';
import { STEP_SECONDS } from '../game/steps';
import { BOARD, squareCenter } from './board';
import type { Limb } from './limb';
import { BODY, LEAN, Mannequin } from './mannequin';
import { PieceMesh, PieceSet, asidePlace, createPieces } from './pieces';
import { HOLDS, SeatedPlay, gripOf } from './seated-play';
import { TABLE } from './table';

/** Joue une partie entière, et montre chaque pas à qui le demande. */
function film(pgn: string, seen: (play: SeatedPlay, pieces: PieceSet, ply: string) => void) {
  const game = readPgn(pgn);
  const pieces = createPieces(game.start);
  const play = new SeatedPlay(pieces, new Mannequin());
  const playback = new Playback(play, game);
  playback.play();
  let steps = 0;
  for (; playback.moving; steps += 1) {
    if (steps > 200_000) throw new Error('la partie ne finit pas');
    playback.advance(STEP_SECONDS);
    const { ply } = playback;
    seen(play, pieces, ply ? `${String(ply.number)}${ply.color} ${ply.san}` : 'départ');
  }
  return { game, pieces };
}

function lengths({ root, joint, end }: Limb): [number, number] {
  return [root.distanceTo(joint), joint.distanceTo(end)];
}

describe('SeatedPlay', () => {
  it('tient chaque pièce blanche de l’Opéra, à chaque pas, sans étirer un os', () => {
    let held = 0;
    let stretched = 0;
    let away = 0;
    let furthest = 0;
    const moved = new Set<string>();
    const unheld = new Set<string>();
    const start = new Map<PieceMesh, Vector3>();
    let before = new Map<PieceMesh, Vector3>();
    film(opera, (play, pieces, ply) => {
      const [upper, fore] = lengths(play.pose.arm);
      stretched = Math.max(
        stretched,
        Math.abs(upper - BODY.arm[0]),
        Math.abs(fore - BODY.arm[1]),
      );
      furthest = Math.max(furthest, play.pose.lean);
      if (play.holding) {
        held += 1;
        away = Math.max(away, play.pose.grip.distanceTo(gripOf(play.holding)));
      }
      // Une pièce menée par les blancs ne bouge que dans la main ou sous elle ; celle qui
      // est prise peut frémir avant, d'un centimètre, quand l'autre arrive de loin.
      const now = new Map(pieces.inAir.map((mesh) => [mesh, mesh.position.clone()]));
      for (const [mesh, at] of now) {
        const last = before.get(mesh);
        if (!ply.includes('w ') || !last || last.distanceTo(at) < 1e-6) continue;
        moved.add(ply);
        const origin = start.get(mesh) ?? last;
        start.set(mesh, origin);
        const visible = origin.distanceTo(at) > 0.01;
        if (visible && play.pose.grip.distanceTo(gripOf(mesh)) > 0.1) unheld.add(ply);
      }
      for (const mesh of start.keys()) if (!now.has(mesh)) start.delete(mesh);
      before = now;
    });

    expect(moved.size).toBe(17);
    expect(held).toBeGreaterThan(2000);
    expect(stretched).toBeLessThan(1e-9);
    expect(away).toBeLessThan(1e-9);
    expect([...unheld]).toEqual([]);
    expect(furthest).toBeLessThan(LEAN.most);
  });

  it('laisse la scène égale à la partie, roques, prise en passant et promotion compris', () => {
    for (const pgn of [opera, specialMoves]) {
      const { game, pieces } = film(pgn, () => undefined);
      const standing = pieces.children.flatMap((child) =>
        child instanceof PieceMesh ? [[child.position.toArray(), child.piece] as const] : [],
      );
      const expected = [...positionAfter(game, game.plies.length)].map(
        ([square, piece]) => [squareCenter(square).toArray(), piece] as const,
      );
      const sorted = (rows: readonly unknown[]) => rows.map((row) => JSON.stringify(row)).sort();
      expect(sorted(standing)).toHaveLength(expected.length);
      expect(sorted(standing)).toEqual(sorted(expected));
    }
  });

  it('atteint toutes les cases avec toutes les pièces, et presque toutes leurs places sur la table', () => {
    const player = new Mannequin();
    const missed: string[] = [];
    const reaches = (name: string, at: Vector3, height: number) => {
      const grip = at.clone().setY(TABLE.height + at.y + height);
      const pose = player.pose({ grip, flat: 0, open: 0, held: 0.008, gaze: grip });
      if (pose.grip.distanceTo(grip) > 1e-6) missed.push(name);
    };
    for (const [type, { height }] of Object.entries(HOLDS)) {
      for (const square of SQUARES) reaches(`${type} ${square}`, squareCenter(square), height);
    }
    for (let place = 0; place < 12; place += 1) {
      reaches(`noire ${String(place)}`, asidePlace('b', place), HOLDS.p.height);
      reaches(`blanche ${String(place)}`, asidePlace('w', place), HOLDS.p.height);
    }

    // Hors d'atteinte : le bout de la rangée des blanches prises, à gauche de l'adversaire,
    // où une promotion peut aller chercher une dame.
    expect(missed).toEqual([3, 4, 5, 9, 10, 11].map((place) => `blanche ${String(place)}`));
  });

  it('garde le coude et le poignet au-dessus de la table', () => {
    const player = new Mannequin();
    let lowest = Infinity;
    for (const square of SQUARES) {
      const grip = squareCenter(square).add(new Vector3(0, TABLE.height + HOLDS.p.height, 0));
      const { arm } = player.pose({ grip, flat: 0, open: 0, held: 0.008, gaze: grip });
      for (const at of [arm.joint, arm.end]) {
        if (at.z < TABLE.depth / 2) lowest = Math.min(lowest, at.y);
      }
    }
    expect(lowest).toBeGreaterThan(TABLE.height + BOARD.thickness + 0.04);
  });
});
