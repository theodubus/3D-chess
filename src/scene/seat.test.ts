import { Chess, type Color, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { positionOf } from '../game/position';
import { type Side, depthUnder } from './arm';
import { squareCenter } from './board';
import { Body, type Comfort, UPRIGHT } from './body';
import { EASY as GRASP, HOLDS, handAt } from './grasp';
import { PieceMesh, type PieceSet, createPieces } from './pieces';
import { finish } from './search';
import { CHIN_REST, REST, RETREAT, SIDE_REST, SUPPORT, Seat, gripOf } from './seat';
import { TABLE } from './table';

const model = await loadPlayerModel();
const EASY: Comfort = { lean: -22, tilt: 14, rise: 0.07 };

const seated = (comfort: Comfort) => new Seat('w', new Body(clone(model), {}, comfort), createPieces(positionOf(new Chess())));

/** Les pièces de cette position, et quelqu'un assis de ce côté. */
function sit(fen?: string, color: Color = 'w'): { pieces: PieceSet; seat: Seat } {
  const pieces = createPieces(positionOf(new Chess(fen)));
  return { pieces, seat: new Seat(color, new Body(clone(model), {}), pieces) };
}

/** La pièce que ce coup met en l'air, encore posée. */
function lifted(pieces: PieceSet, from: Square, to: Square): PieceMesh {
  pieces.begin({ kind: 'move', from, to }, undefined, true);
  const [mesh] = pieces.inAir;
  if (!mesh) throw new Error(`rien en ${from}`);
  return mesh;
}

/** Mène cette main jusqu'au bout de son trajet, et montre chaque pas ; rend leur nombre. */
function follow(seat: Seat, side: Side, seen: () => void = () => undefined): number {
  let steps = 0;
  for (let there = false; !there; steps += 1) {
    if (steps > 2000) throw new Error('la main n’arrive pas');
    there = seat.follow(side);
    seen();
  }
  return steps;
}

/** De combien la peau de ce bras entre dans quelque chose, au pire, en mètres. */
function inside(seat: Seat, side: Side, depth: (at: Vector3) => number): number {
  let most = 0;
  seat.body.attempt(seat.posture);
  seat.body.feel(side, (at) => {
    most = Math.max(most, depth(at));
    return false;
  });
  return most;
}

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

describe('les places des mains', () => {
  it('ne retiennent plus le dos de qui s’adosse, et restent celles de tous pour les autres', () => {
    expect(seated({ ...UPRIGHT, lean: 0 }).posture.right).toBe(REST.right);
    expect(seated(EASY).posture.left).toEqual({ ...REST.left, lean: EASY.lean });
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

  it('part aussitôt avec une main qui l’appelle, et c’est de là qu’il revient', () => {
    const seat = seated(EASY);
    const { right } = seat.posture;
    seat.recline(1 / 60);
    seat.posture = { ...seat.posture, right: { ...right, lean: 20 } };
    seat.recline(1 / 60);
    seat.posture = { ...seat.posture, right };
    seat.recline(1 / 60);
    expect(late(seat)).toBeGreaterThan(38);
  });

  it('suit aussitôt ses mains au bord d’une chaise, et s’oublie quand on le remet au repos', () => {
    expect(late(thrown({ ...UPRIGHT, lean: 0 }))).toBe(0);
    const seat = thrown(EASY);
    seat.recline(0.01);
    seat.settle();
    expect(late(seat)).toBe(0);
  });
});

describe('foresee', () => {
  /** Quelqu'un dont la main gauche rentre de là où elle s'appuie, et le nombre de pas qu'elle y met. */
  const returning = () => {
    const launch = () => {
      const { seat } = sit();
      seat.posture = { ...seat.posture, left: SUPPORT.left };
      expect(finish(seat.goHome('left'))).toBe(true);
      return seat;
    };
    return { seat: launch(), steps: follow(launch(), 'left') };
  };

  it('dit où en sera une main en chemin, et la laisse finir du même pas', () => {
    const { seat, steps } = returning();
    follow(seat.foresee(0), 'left');
    for (let step = 0; step < 20; step += 1) expect(seat.follow('left')).toBe(false);
    const then = seat.foresee(30);
    expect(then.moving).toBe(true);
    for (let step = 0; step < 30; step += 1) seat.follow('left');
    expect(then.posture.left).toEqual(seat.posture.left);
    expect(then.posture.left.grip.distanceTo(SUPPORT.left.grip)).toBeGreaterThan(0.01);
    expect(follow(then, 'left')).toBe(steps - 50);
    expect(then.posture.left).toBe(REST.left);
  });

  it('la dit arrivée au pas où elle arrive, et pas avant', () => {
    const { seat, steps } = returning();
    expect(seat.foresee(steps - 1).moving).toBe(true);
    for (const later of [steps, steps + 40]) {
      const then = seat.foresee(later);
      expect(then.moving).toBe(false);
      expect(then.posture.left).toBe(REST.left);
      // Une main qui ne va nulle part y est déjà.
      expect(then.follow('left')).toBe(true);
    }
  });

  it('tient tant qu’aucune main n’est partie depuis, et rend les mains qu’il a lancées', () => {
    const { seat, steps } = returning();
    expect(seat.steady).toBe(false);
    const then = seat.foresee(steps);
    expect(seat.steady).toBe(true);
    then.habits.place = 'side';
    finish(then.goHome('left'));
    for (let step = 0; step < steps; step += 1) seat.follow('left');
    expect(seat.moving).toBe(false);

    seat.adopt(then);
    expect(seat.habits.place).toBe('side');
    expect(seat.moving).toBe(true);
    follow(seat, 'left');
    expect(seat.posture.left).toBe(SIDE_REST);

    seat.posture = { ...seat.posture, right: SUPPORT.right };
    finish(seat.goHome('right'));
    expect(seat.steady).toBe(false);
    expect(seat.moving).toBe(true);
    follow(seat, 'right');
    expect(seat.moving).toBe(false);
  });
});

describe('goHome', () => {
  it.each([
    ['les blancs', 'w', '4k3/8/8/8/8/5PPP/5PPP/4K1NR w - - 0 1'],
    ['les noirs', 'b', 'rnk5/ppp5/ppp5/8/8/8/8/4K3 b - - 0 1'],
  ] as const)('passe au-dessus des pièces de son côté, pour %s', (_, color, fen) => {
    const { pieces, seat } = sit(fen, color);
    const solids = pieces.solids();
    const among = (at: Vector3) => {
      const [x, z] = color === 'w' ? [at.x, at.z] : [-at.x, -at.z];
      return solids(new Vector3(x, at.y - TABLE.height, z));
    };
    // Basse, de l'autre côté de ses pions : tout droit, elle les traverserait d'un centimètre et demi.
    seat.posture = { ...seat.posture, right: handAt('right', new Vector3(0.137, TABLE.height + 0.05, 0.03), GRASP, HOLDS.p.radius) };
    finish(seat.goHome('right'));
    let deepest = 0;
    follow(seat, 'right', () => (deepest = Math.max(deepest, inside(seat, 'right', among))));
    expect(deepest).toBeLessThan(0.0005);
    expect(seat.posture.right).toBe(REST.right);
  });

  it('contourne le bras de l’autre joueur', () => {
    const { pieces, seat } = sit('8/8/8/4k3/8/8/8/K7 w - - 0 1');
    const rival = new Seat('b', new Body(clone(model), {}), pieces);
    seat.rival = rival;
    // À la droite des blancs, entre leur main appuyée et sa place.
    rival.posture = { ...rival.posture, left: { ...SUPPORT.left, grip: new Vector3(-0.27, 0.7532, -0.33) } };
    seat.posture = { ...seat.posture, right: SUPPORT.right };
    finish(seat.goHome('right'));
    rival.body.attempt(rival.posture);
    const arm = rival.body.coverOf('left');
    let deepest = 0;
    follow(seat, 'right', () => {
      deepest = Math.max(deepest, inside(seat, 'right', ({ x, y, z }) => depthUnder(arm, new Vector3(-x, y, -z))));
    });
    expect(deepest).toBeLessThan(0.0005);
  });

  it('contourne son propre bras gauche, là où il est', () => {
    const { seat } = sit('8/8/8/4k3/8/8/8/K7 w - - 0 1');
    seat.posture = {
      ...seat.posture,
      right: { ...SUPPORT.right, grip: new Vector3(0.17, 0.83, -0.1) },
      left: { ...SUPPORT.left, grip: new Vector3(0.14, 0.7532, -0.02) },
    };
    finish(seat.goHome('right'));
    let deepest = 0;
    follow(seat, 'right', () => (deepest = Math.max(deepest, inside(seat, 'right', (at) => seat.body.depthAt('left', at)))));
    expect(deepest).toBeLessThan(0.0005);
  });

  it('ne fait aucun détour pour son autre bras, s’il sera parti quand elle passera', () => {
    const { seat } = sit('8/8/8/4k3/8/8/8/K7 w - - 0 1');
    const right = { ...SUPPORT.right, grip: new Vector3(0.17, 0.83, -0.1) };
    const left = { ...SUPPORT.left, grip: new Vector3(0.14, 0.7532, -0.02) };
    const highest = (leaves: boolean) => {
      seat.settle();
      seat.posture = { ...seat.posture, right, left };
      if (leaves) finish(seat.goHome('left'));
      finish(seat.goHome('right'));
      let [high, deepest] = [0, 0];
      follow(seat, 'right', () => {
        seat.follow('left');
        high = Math.max(high, seat.posture.right.grip.y);
        deepest = Math.max(deepest, inside(seat, 'right', (at) => seat.body.depthAt('left', at)));
      });
      expect(deepest).toBeLessThan(0.0005);
      return high;
    };
    expect(highest(true)).toBeLessThan(highest(false) - 0.01);
    // La main gauche, sous la droite, cherche longtemps par où sortir : une machine chargée y passe plusieurs secondes.
  }, 30_000);

  it.each([
    ['ne fait aucun détour pour le bras d’en face, s’il sera parti quand elle passera', SUPPORT.right.grip, new Vector3(-0.2, 0.7532, -0.3), false, 0.011],
    ['attend que le bras d’en face soit parti, s’il lui barre le chemin', new Vector3(-0.29, 0.84, 0.02), new Vector3(0.02, 0.78, -0.2), true, 0.035],
  ] as const)('%s', (_, from, facing, waits, most) => {
    const { pieces, seat } = sit('8/8/8/4k3/8/8/8/K7 w - - 0 1');
    const rival = new Seat('b', new Body(clone(model), {}), pieces);
    seat.rival = rival;
    rival.posture = { ...rival.posture, left: { ...SUPPORT.left, grip: facing } };
    seat.posture = { ...seat.posture, right: { ...SUPPORT.right, grip: from } };
    finish(rival.goHome('left'));
    finish(seat.goHome('right'));
    let [deepest, waited, high] = [0, 0, 0];
    follow(seat, 'right', () => {
      rival.follow('left');
      rival.body.attempt(rival.posture);
      const arm = rival.body.coverOf('left');
      if (seat.posture.right.grip.distanceTo(from) < 1e-6) waited += 1;
      high = Math.max(high, seat.posture.right.grip.y - from.y);
      deepest = Math.max(deepest, inside(seat, 'right', ({ x, y, z }) => depthUnder(arm, new Vector3(-x, y, -z))));
    });
    expect(deepest).toBeLessThan(0.0005);
    expect(waited > 20).toBe(waits);
    // Un centimètre est le moins qu'elle monte ; un détour la ferait passer bien plus haut.
    expect(high).toBeLessThan(most);
  });

  it('lâche la pièce qu’elle vient de poser en montant, sans s’écarter de son chemin', () => {
    const { pieces, seat } = sit('4k3/8/8/8/2PPP3/2PPP3/8/4K3 w - - 0 1');
    const pawn = pieces.children.find(({ position }) => position.distanceTo(squareCenter('d4')) < 1e-9);
    if (!(pawn instanceof PieceMesh)) throw new Error('rien en d4');
    const held = handAt('right', gripOf(pawn, pawn.position), GRASP, HOLDS.p.radius);
    seat.posture = { ...seat.posture, right: held };
    finish(seat.goHome('right', pawn));
    const way = REST.right.grip.clone().sub(held.grip).setY(0).normalize();
    let [aside, deepest] = [0, 0];
    const solids = pieces.solids(0, [pawn]);
    follow(seat, 'right', () => {
      const gone = seat.posture.right.grip.clone().sub(held.grip).setY(0);
      aside = Math.max(aside, gone.addScaledVector(way, -gone.dot(way)).length());
      deepest = Math.max(deepest, inside(seat, 'right', ({ x, y, z }) => solids(new Vector3(x, y - TABLE.height, z))));
    });
    expect(aside).toBeLessThan(0.0005);
  });

  it('porte la main au menton par-dessous, plus en avant et plus haut que la ligne droite, sans entrer dans la poitrine', () => {
    const { seat } = sit();
    seat.habits.place = 'chin';
    finish(seat.goHome('left'));
    const path: Vector3[] = [];
    let deepest = 0;
    follow(seat, 'left', () => {
      path.push(seat.posture.left.grip.clone());
      deepest = Math.max(deepest, inside(seat, 'left', (at) => seat.body.trunkDepthAt(at)));
    });
    expect(seat.posture.left).toBe(CHIN_REST);
    expect(deepest).toBeLessThan(0.0015);
    expect(Math.min(...path.map(({ z }) => z))).toBeLessThan(CHIN_REST.grip.z - 0.03);
  });

  it('penche et redresse le dos avec la main, du départ à l’arrivée', () => {
    const { seat } = sit('8/8/8/4k3/8/8/8/K7 w - - 0 1');
    // Loin devant : le dos se penche pour elle, et se redresse pendant qu'elle rentre.
    seat.posture = { ...seat.posture, left: { ...SUPPORT.left, grip: new Vector3(-0.15, 0.82, -0.15) } };
    const leaned = seat.body.leanOf(seat.posture);
    const rest = seat.body.leanOf({ ...seat.posture, left: REST.left });
    expect(leaned).toBeGreaterThan(rest + 10);
    finish(seat.goHome('left'));
    const leans: number[] = [];
    follow(seat, 'left', () => leans.push(seat.posture.left.lean));
    expect(leans[0]).toBeCloseTo(leaned, 1);
    expect(leans.at(-2)).toBeCloseTo(rest, 1);
  });
});

describe('makeRoom', () => {
  const ROOKS = '4k3/8/8/8/8/8/8/R3K2R w - - 0 1';
  const beside = { ...SUPPORT.left, grip: new Vector3(-0.1925, 0.7532, 0.3) };
  it.each([
    ['laisse la main gauche loin du trajet', ROOKS, 'a1', 'a2', REST.left, false],
    ['l’écarte d’une pièce qui passe contre elle', ROOKS, 'a1', 'a2', beside, true],
    ['la laisse pour une pièce de l’autre côté', ROOKS, 'h1', 'h2', beside, false],
    ['l’écarte quand le dos se penche loin au-dessus d’elle', ROOKS, 'a1', 'a8', REST.left, true],
  ] as const)('%s', (_, fen, from, to, left, goes) => {
    const { pieces, seat } = sit(fen);
    seat.posture = { ...seat.posture, left };
    finish(seat.makeRoom('right', lifted(pieces, from, to)));
    expect(seat.moving).toBe(goes);
    follow(seat, 'left');
    expect(seat.posture.left).toBe(goes ? SUPPORT.left : left);
  });

  it('laisse où elle est une main déjà écartée', () => {
    const { pieces, seat } = sit(ROOKS);
    seat.posture = { ...seat.posture, left: SUPPORT.left };
    finish(seat.makeRoom('right', lifted(pieces, 'a1', 'a8')));
    expect(seat.moving).toBe(false);
  });
});

describe('makeWay', () => {
  /** Les noirs mènent cette tour devant les blancs, dont la main gauche est à côté de l'échiquier. */
  const passing = (fen: string, from: Square, to: Square, ready: (seat: Seat) => void = () => undefined) => {
    const { pieces, seat } = sit(`${fen} b - - 0 1`);
    const player = new Seat('b', new Body(clone(model), {}), pieces);
    [seat.rival, player.rival] = [player, seat];
    seat.habits.place = 'side';
    ready(seat);
    finish(seat.makeWay(player, 'right', lifted(pieces, from, to)));
    const { moving } = seat;
    for (const side of ['right', 'left'] as const) follow(seat, side);
    return { moving, seat };
  };
  const [FAR, NEAR] = ['3rk3/8/8/8/8/8/8/K7', '4k3/8/3r4/8/8/8/8/K7'];
  /** La main gauche posée loin devant : de ce côté, son avant-bras passe au-dessus de l'échiquier. */
  const over = { ...SUPPORT.left, grip: new Vector3(-0.0275, 0.84, -0.33) };

  it('retire la main gauche devant laquelle passe la pièce, et elle rentrera au bord de la table', () => {
    const { seat } = passing(FAR, 'd8', 'd2');
    expect(seat.posture.left).toBe(RETREAT.left);
    expect(seat.posture.right).toBe(REST.right);
    expect(seat.habits.place).toBe('edge');
  });

  it('retire la droite seule, et laisse l’autre à ses habitudes', () => {
    const { seat } = passing('4kr2/8/8/8/8/8/8/K7', 'f8', 'f2');
    expect(seat.posture.right).toBe(RETREAT.right);
    expect(seat.posture.left).toBe(REST.left);
    expect(seat.habits.place).toBe('side');
  });

  it('ne bouge pas pour une pièce qui reste loin, ni une main déjà retirée', () => {
    expect(passing(FAR, 'd8', 'd5').moving).toBe(false);
    expect(passing(FAR, 'd8', 'd1', (seat) => (seat.posture = { ...seat.posture, ...RETREAT })).moving).toBe(false);
  });

  it('retire un bras que l’autre traverserait, même si sa main est loin de la pièce', () => {
    const { seat } = passing(NEAR, 'd6', 'd5', (one) => (one.posture = { ...one.posture, left: over }));
    expect(seat.posture.left).toBe(RETREAT.left);
    expect(seat.posture.right).toBe(REST.right);
  });

  it('regarde où sont ses bras maintenant, pas où les a mis le dernier essai', () => {
    expect(passing(NEAR, 'd6', 'd5', (seat) => { seat.body.attempt({ ...seat.posture, left: over }); }).moving).toBe(false);
  });
});

describe('gripOf', () => {
  it('tient une pièce à sa hauteur, au-dessus de là où est son pied', () => {
    const { pieces } = sit();
    const at = new Vector3(0.1, 0.05, -0.2);
    const mesh = lifted(pieces, 'e2', 'e4');
    expect(gripOf(mesh, at).toArray()).toEqual([0.1, TABLE.height + 0.05 + HOLDS.p.height, -0.2]);
  });
});

describe('see', () => {
  it('montre la scène de sa place : chacun a l’autre en face, et l’échiquier devant lui', () => {
    const at = new Vector3(0.1, 0.8, -0.2);
    expect(sit().seat.see(at)).toEqual(at);
    expect(sit(undefined, 'b').seat.see(at)).toEqual(new Vector3(-0.1, 0.8, 0.2));
  });
});
