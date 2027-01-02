import { Chess } from 'chess.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { positionOf } from '../game/position';
import { Body, type Comfort, UPRIGHT } from './body';
import { createPieces } from './pieces';
import { Seat } from './seat';

const model = await loadPlayerModel();
const EASY: Comfort = { lean: -22, tilt: 14, rise: 0.07 };

const seated = (comfort: Comfort) => new Seat('w', new Body(clone(model), {}, comfort), createPieces(positionOf(new Chess())));

describe.each([['au bord d’une chaise', UPRIGHT], ['adossé', EASY]] as const)('quelqu’un %s', (_, comfort) => {
  it('laisse où elles sont ses mains déjà posées, dans le coup qu’on prévoit comme dans le suivant', () => {
    const seat = seated(comfort);
    const then = seat.foresee(10);
    for (const one of [seat, then]) {
      // Une main qui repartait vers sa propre place se levait d'un centimètre, puis se reposait, à presque chaque coup.
      for (const side of ['right', 'left'] as const) expect(one.goHome(side).next(), side).toEqual({ done: true, value: false });
      expect(one.moving).toBe(false);
    }
    seat.adopt(then);
    expect(seat.goHome('left').next()).toEqual({ done: true, value: false });
  });
});

describe('recline', () => {
  /** De combien le dos est en retard sur ses mains, en degrés, après ce temps. */
  const late = (seat: Seat) => seat.lean - seat.body.leanOf(seat.posture);
  /** Penche le dos sur une main qui le demande, puis la lui rend d'un coup. */
  const thrown = (comfort: Comfort) => {
    const seat = seated(comfort);
    const { right } = seat.posture;
    seat.posture = { ...seat.posture, right: { ...right, lean: 20 } };
    seat.recline(0.1);
    expect(seat.lean).toBeCloseTo(20, 1);
    seat.posture = { ...seat.posture, right };
    return seat;
  };

  it('revient sans hâte ni rebond dans ce qui le porte', () => {
    const seat = thrown(EASY);
    const path = Array.from({ length: 60 }, () => {
      seat.recline(1 / 60);
      return late(seat);
    });
    expect(path[0]).toBeGreaterThan(38);
    expect(path[11]).toBeGreaterThan(10);
    expect(path[11]).toBeLessThan(25);
    expect(path.at(-1)).toBeLessThan(0.2);
    expect(Math.min(...path)).toBeGreaterThanOrEqual(0);
  });

  it('ne prend aucun retard sur une main qui porte une pièce, et rattrape celui d’avant', () => {
    const seat = seated(EASY);
    const { right } = seat.posture;
    for (let lean = 20; lean > -15; lean -= 1) {
      seat.posture = { ...seat.posture, right: { ...right, lean } };
      seat.recline(1 / 60, true);
      expect(late(seat)).toBeCloseTo(0, 9);
    }
    const behind = thrown(EASY);
    behind.recline(1 / 60);
    const before = late(behind);
    behind.recline(0.1, true);
    expect(late(behind)).toBeCloseTo(before * Math.exp(-0.9), 1);
  });

  it('suit aussitôt ses mains au bord d’une chaise, et s’oublie quand on le remet au repos', () => {
    expect(late(thrown({ ...UPRIGHT, lean: 0 }))).toBe(0);
    const seat = thrown(EASY);
    seat.recline(0.01);
    seat.settle();
    expect(late(seat)).toBe(0);
  });
});
