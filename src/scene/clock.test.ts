import type { Color } from 'chess.js';
import {
  Box3,
  MathUtils,
  type Mesh,
  type MeshBasicMaterial,
  type Object3D,
  Raycaster,
  Triangle,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD_SIDE } from './board';
import { CLOCK, TableClock } from './clock';
import { asidePlace, createPieces } from './pieces';
import { createScene } from './scene';
import { TABLE } from './table';

const mesh = (dial: Object3D, name: string) => dial.getObjectByName(name) as Mesh;
const ink = (dial: Object3D) => mesh(dial, 'digits').material as MeshBasicMaterial;
const panel = (dial: Object3D) => mesh(dial, 'panel').material as MeshBasicMaterial;

const luminance = ({ color: { r, g, b } }: MeshBasicMaterial) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Le rayon d'une pièce autour de son axe : ses formes sont tournées, sauf le cavalier. */
function radiusOf({ geometry }: Mesh): number {
  geometry.computeBoundingBox();
  return (geometry.boundingBox as Box3).max.x;
}

/** Les cadrans d'une couleur : celui que voient les blancs, puis celui que voient les noirs. */
function dialsOf(clock: TableClock, color: Color): Object3D[] {
  const dials: Object3D[] = [];
  clock.traverse((object) => {
    if (object.name === (color === 'w' ? 'white-dial' : 'black-dial')) dials.push(object);
  });
  return dials;
}

// Où regarder dans un chiffre pour savoir quelles barres y sont allumées, en parts de sa boîte :
// en haut, au milieu, en bas, puis les deux de gauche et les deux de droite.
const LOOK = [
  [0.5, 0.95], [0.5, 0.5], [0.5, 0.05],
  [0.1, 0.72], [0.1, 0.28], [0.9, 0.72], [0.9, 0.28],
] as const;
const READ: Record<string, string> = {
  '1011111': '0', '1110110': '2', '1110011': '3', '0101011': '4', '1111001': '5',
  '1111101': '6', '1000011': '7', '1111111': '8', '1111011': '9',
};

/** Les signes d'un cadran, de gauche à droite : d'où à où va l'encre de chacun, et de quoi regarder dedans. */
function signsOf(dial: Object3D) {
  const { geometry } = mesh(dial, 'digits');
  const at = geometry.getAttribute('position');
  const index = [...(geometry.index?.array ?? [])];
  const triangles = Array.from({ length: index.length / 3 }, (_, k) => {
    const [a = 0, b = 0, c = 0] = index.slice(3 * k, 3 * k + 3);
    const corner = (i: number) => new Vector3().fromBufferAttribute(at, i);
    return new Triangle(corner(a), corner(b), corner(c));
  });
  const inked = (x: number, y: number) =>
    triangles.some((triangle) => triangle.containsPoint(new Vector3(x, y, 0)));

  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox as Box3;
  const step = 0.0004;
  const signs: { from: number; to: number }[] = [];
  let open: { from: number; to: number } | undefined;
  for (let x = min.x; x <= max.x + step; x += step) {
    let filled = false;
    for (let y = min.y; y <= max.y && !filled; y += step) filled = inked(x, y);
    if (filled) {
      if (!open) signs.push((open = { from: x, to: x }));
      open.to = x;
    } else open = undefined;
  }

  return { signs, inked, min, height: max.y - min.y };
}

/** Lit un cadran comme un œil : l'encre se découpe en signes, et chaque signe se reconnaît à sa forme. */
function read(dial: Object3D): string {
  const { signs, inked, min, height } = signsOf(dial);
  return signs
    .map(({ from, to }) => {
      const lit = LOOK.map(([u, v]) => (inked(from + u * (to - from), min.y + v * height) ? '1' : '0'));
      // Un signe étroit est un un, qui monte jusqu'en haut, ou deux points, qui n'y vont pas.
      if (to - from < height / 4) return lit[0] === '1' || inked((from + to) / 2, min.y + 0.9 * height) ? '1' : ':';
      return READ[lit.join('')] ?? '?';
    })
    .join('');
}

describe('TableClock', () => {
  it('montre à chacun le temps des deux, de chaque côté de la table', () => {
    const clock = new TableClock();
    clock.show({ w: 299_000, b: 754_000 }, null);

    expect(dialsOf(clock, 'w').map(read)).toEqual(['4:59', '4:59']);
    expect(dialsOf(clock, 'b').map(read)).toEqual(['12:34', '12:34']);
  });

  it('écrit tous les chiffres, et suit le temps', () => {
    const clock = new TableClock();
    const [white] = dialsOf(clock, 'w');
    if (!white) throw new Error('cadran absent');
    expect(read(white)).toBe('0:00');
    for (const [ms, text] of [
      [4_036_000, '67:16'],
      [1_188_000, '19:48'],
      [203_000, '3:23'],
      [900, '0:01'],
      [0, '0:00'],
    ] as const) {
      clock.show({ w: ms, b: 0 }, 'w');
      expect(read(white)).toBe(text);
    }
  });

  it('met les deux points au milieu de l’air que laissent les chiffres d’à côté', () => {
    const clock = new TableClock();
    clock.show({ w: 0, b: 0 }, null);
    const [minutes, colon, seconds] = signsOf(dialsOf(clock, 'w')[0] as Object3D).signs;
    if (!minutes || !colon || !seconds) throw new Error('signe absent');
    const [before, after] = [colon.from - minutes.to, seconds.from - colon.to];
    expect(before).toBeGreaterThan(0.001);
    // À la finesse près du regard.
    expect(Math.abs(before - after)).toBeLessThan(0.0009);
  });

  it('n’a pas à récrire un temps qui se lit pareil, et libère celui qu’elle remplace', () => {
    const clock = new TableClock();
    const digits = mesh(dialsOf(clock, 'w')[0] as Object3D, 'digits');
    clock.show({ w: 60_000, b: 0 }, 'w');
    const written = digits.geometry;
    let freed = 0;
    written.addEventListener('dispose', () => (freed += 1));

    clock.show({ w: 59_500, b: 0 }, 'w');
    clock.show({ w: 59_500, b: 0 }, null);
    expect(digits.geometry).toBe(written);
    clock.show({ w: 58_500, b: 0 }, 'w');
    expect(digits.geometry).not.toBe(written);
    expect(freed).toBe(1);
  });

  it('dit si son image a changé', () => {
    const clock = new TableClock();
    expect(clock.show({ w: 0, b: 0 }, null)).toBe(false);
    expect(clock.show({ w: 60_000, b: 60_000 }, 'w')).toBe(true);
    expect(clock.show({ w: 59_100, b: 60_000 }, 'w')).toBe(false);
    // Chacun des deux temps, et celui qui tourne, y suffit seul.
    expect(clock.show({ w: 59_000, b: 60_000 }, 'w')).toBe(true);
    expect(clock.show({ w: 59_000, b: 50_000 }, 'w')).toBe(true);
    expect(clock.show({ w: 59_000, b: 50_000 }, null)).toBe(true);
    expect(clock.show({ w: 59_000, b: 50_000 }, 'b')).toBe(true);
    expect(clock.show({ w: 59_000, b: 50_000 }, 'b')).toBe(false);
  });

  it('allume le cadran de celui qui réfléchit, et garde de quoi lire l’autre', () => {
    const clock = new TableClock();
    /** Le contraste d'un cadran, comme le comptent les règles d'accessibilité. */
    const contrasts = (color: Color) =>
      dialsOf(clock, color).map((dial) => {
        const [dark = 0, light = 0] = [panel(dial), ink(dial)].map(luminance).sort((a, b) => a - b);
        return (light + 0.05) / (dark + 0.05);
      });
    const waiting = { w: contrasts('w'), b: contrasts('b') };
    for (const contrast of [...waiting.w, ...waiting.b]) {
      // Ce qu'elles demandent pour un texte ordinaire.
      expect(contrast).toBeGreaterThan(4.5);
      expect(contrast).toBeLessThan(9);
    }

    for (const [running, other] of [['w', 'b'], ['b', 'w']] as const) {
      clock.show({ w: 0, b: 0 }, running);
      for (const contrast of contrasts(running)) expect(contrast).toBeGreaterThan(9);
      expect(contrasts(other)).toEqual(waiting[other]);
    }
    clock.show({ w: 0, b: 0 }, null);
    expect({ w: contrasts('w'), b: contrasts('b') }).toEqual(waiting);
  });

  it('fait tenir le plus long des temps dans son cadran, au milieu', () => {
    const clock = new TableClock();
    for (const text of [5_999_000, 5_000]) {
      clock.show({ w: text, b: text }, null);
      for (const dial of [...dialsOf(clock, 'w'), ...dialsOf(clock, 'b')]) {
        const box = (name: string) => {
          const { geometry } = mesh(dial, name);
          geometry.computeBoundingBox();
          return geometry.boundingBox as Box3;
        };
        const [digits, paper] = [box('digits'), box('panel')];
        expect(digits.max.x).toBeLessThan(paper.max.x);
        expect(digits.max.y).toBeLessThan(paper.max.y);
        expect(digits.min.y).toBeCloseTo(-digits.max.y, 6);
        expect(digits.min.x).toBeCloseTo(-digits.max.x, 6);
      }
    }
  });

  it('met le temps de chacun de son côté, tourné vers qui le lit et devant le bois', () => {
    const clock = new TableClock();
    clock.updateMatrixWorld();
    const body = mesh(clock, 'clock-body');
    for (const [color, side, own] of [
      ['w', 0, true],
      ['b', 0, false],
      ['b', 1, true],
      ['w', 1, false],
    ] as const) {
      const dial = dialsOf(clock, color)[side] as Object3D;
      const other = dialsOf(clock, color === 'w' ? 'b' : 'w')[side] as Object3D;
      const towards = side === 0 ? 1 : -1;
      const normal = new Vector3(0, 0, 1).transformDirection(dial.matrixWorld);
      const up = new Vector3(0, 1, 0).transformDirection(dial.matrixWorld);
      const at = dial.getWorldPosition(new Vector3());
      // Penché vers le haut, comme la caméra qui le regarde.
      expect(normal.z * towards).toBeGreaterThan(0.8);
      expect(normal.y).toBeGreaterThan(0.3);
      expect(up.y).toBeGreaterThan(0.8);
      expect((at.z - other.getWorldPosition(new Vector3()).z) * towards > 0).toBe(own);
      // Un cheveu devant son pan, d'un bord à l'autre.
      for (const height of [-0.02, 0.02]) {
        const eye = dial.localToWorld(new Vector3(0, height, 0.01));
        const [wood] = new Raycaster(eye, normal.clone().negate()).intersectObject(body);
        expect(wood?.distance).toBeGreaterThan(0.01);
        expect(wood?.distance).toBeLessThan(0.011);
      }
      expect(mesh(dial, 'digits').position.z).toBeGreaterThan(0);
      const [paper, wood] = [new Box3().setFromObject(mesh(dial, 'panel')), new Box3().setFromObject(body)];
      expect(wood.expandByScalar(0.001).containsBox(paper)).toBe(true);
    }
  });

  it('se pose sur la table avec son ombre, sans toucher l’échiquier ni aucune place d’une pièce prise', () => {
    const clock = new TableClock();
    const scene = createScene(createPieces(new Map()), undefined, clock);
    scene.updateMatrixWorld();
    const body = mesh(clock, 'clock-body');
    const box = new Box3().setFromObject(body);

    expect(scene.getObjectByName('clock')).toBe(clock);
    expect(box.min.y).toBeCloseTo(TABLE.height, 6);
    expect(box.max.y).toBeCloseTo(TABLE.height + CLOCK.height, 6);
    expect(box.min.x).toBeGreaterThan(-TABLE.width / 2);
    expect(box.max.x).toBeLessThan(-BOARD_SIDE / 2);
    expect([body.castShadow, body.receiveShadow]).toEqual([true, true]);

    const king = createPieces(new Map([['a1', { color: 'w', type: 'k' }]])).children[0] as Mesh;
    for (const color of ['w', 'b'] as const) {
      for (let place = 0; place < 24; place += 1) {
        const at = asidePlace(color, place).setY(TABLE.height);
        expect(box.distanceToPoint(at), `${color} ${String(place)}`).toBeGreaterThan(radiusOf(king));
      }
    }
  });
});

describe('sa place, et sa bascule', () => {
  const clock = new TableClock();
  createScene(createPieces(new Map()), undefined, clock);
  const rocker = mesh(clock, 'clock-rocker');
  /** La place que prend une part de la pendule, une fois la scène montée. */
  const boxOf = (part: Object3D) => {
    clock.updateMatrixWorld(true);
    return new Box3().setFromObject(part, true);
  };
  /** Le dessus de la bascule, à son bout devant ce joueur. */
  const endFor = (color: Color) => {
    clock.updateMatrixWorld(true);
    const ends = [-1, 1].map((side) => rocker.localToWorld(new Vector3((side * 0.092) / 2, 0.0025, 0)));
    const [end] = ends.filter(({ z }) => z > 0 === (color === 'w'));
    return end?.y ?? NaN;
  };

  it('est au milieu du côté, et quinze pièces prises laissent autour d’elle la place d’une main', () => {
    for (const running of ['w', 'b'] as const) {
      clock.show({ w: 0, b: 0 }, running);
      const box = boxOf(clock);
      expect(box.max.z).toBeCloseTo(-box.min.z, 6);
      for (const color of ['w', 'b'] as const) {
        for (let place = 0; place < 15; place += 1) {
          const at = asidePlace(color, place).setY(TABLE.height);
          expect(box.distanceToPoint(at), `${color} ${String(place)}`).toBeGreaterThan(0.04);
        }
      }
    }
  });

  it('baisse la bascule du côté de qui vient de jouer, et l’y laisse tant que rien ne tourne', () => {
    const still = new TableClock();
    expect(mesh(still, 'clock-rocker').rotation.z).toBe(0);

    // C'est aux blancs : les noirs viennent d'appuyer.
    for (const [running, other] of [['w', 'b'], ['b', 'w']] as const) {
      clock.show({ w: 60_000, b: 60_000 }, running);
      const [up, down] = [endFor(running), endFor(other)];
      expect(up - down).toBeGreaterThan(0.005);
      clock.show({ w: 60_000, b: 60_000 }, null);
      expect([endFor(running), endFor(other)]).toEqual([up, down]);
    }
  });

  it('garde la bascule au-dessus du toit, et sous la hauteur que les pièces évitent', () => {
    for (const running of ['w', 'b'] as const) {
      clock.show({ w: 0, b: 0 }, running);
      const { min, max } = boxOf(rocker);
      expect(max.y).toBeLessThanOrEqual(TABLE.height + CLOCK.height);
      const along = { x: 0, z: 0.04 };
      for (const side of [-1, 1]) {
        const eye = new Vector3(CLOCK.x + along.x, min.y, side * along.z);
        const [wood] = new Raycaster(eye, new Vector3(0, -1, 0)).intersectObject(mesh(clock, 'clock-body'));
        expect(wood?.distance).toBeGreaterThan(0);
      }
      // Ce qu'une main ou une pièce évite l'entoure : chacun de ses points y est.
      const vertices = rocker.geometry.getAttribute('position');
      for (let index = 0; index < vertices.count; index += 1) {
        const at = rocker.localToWorld(new Vector3().fromBufferAttribute(vertices, index));
        at.y -= TABLE.height;
        expect(clock.depthAt(at, 1e-3)).toBeGreaterThan(0);
      }
    }
  });
});

describe('topUnder', () => {
  it('monte jusqu’en haut de la pendule sous une pièce qui la touche, et nulle part ailleurs', () => {
    const clock = new TableClock();
    const [right, front] = [CLOCK.x + CLOCK.width / 2, CLOCK.z + CLOCK.depth / 2];
    const [left, back] = [CLOCK.x - CLOCK.width / 2, CLOCK.z - CLOCK.depth / 2];
    const top = (x: number, z: number) => clock.topUnder(new Vector3(x, 0, z), 0.02);

    expect(top(CLOCK.x, CLOCK.z)).toBe(CLOCK.height);
    const cases: [near: [number, number], far: [number, number]][] = [
      [[right + 0.019, CLOCK.z], [right + 0.021, CLOCK.z]],
      [[left - 0.019, CLOCK.z], [left - 0.021, CLOCK.z]],
      [[CLOCK.x, front + 0.019], [CLOCK.x, front + 0.021]],
      [[CLOCK.x, back - 0.019], [CLOCK.x, back - 0.021]],
      // Au coin, la pièce est ronde.
      [[right + 0.014, front + 0.014], [right + 0.015, front + 0.015]],
    ];
    for (const [near, far] of cases) {
      expect(top(...near)).toBe(CLOCK.height);
      expect(top(...far)).toBe(0);
    }
    // Celle qui la frôle tout juste passe à côté.
    const at = new Vector3(right + 0.02, 0, CLOCK.z);
    expect(clock.topUnder(at, Math.abs(at.x - CLOCK.x) - CLOCK.width / 2)).toBe(0);
  });

  it('ne gêne rien tant qu’on ne la voit pas', () => {
    const clock = new TableClock();
    clock.visible = false;

    expect(clock.topUnder(new Vector3(CLOCK.x, 0, CLOCK.z), 0.02)).toBe(0);
  });

  it('fait passer par-dessus la pendule une pièce prise qui la croise', () => {
    const clock = new TableClock();
    const taken = createPieces(new Map([['a1', { color: 'w', type: 'q' }]]));
    createScene(taken, undefined, clock);
    const queen = taken.children[0] as Mesh;
    taken.begin({ kind: 'remove', square: 'a1' });

    let crossed = 0;
    for (let done = false; !done; ) {
      done = taken.step();
      const top = clock.topUnder(queen.position, radiusOf(queen));
      if (top > 0) crossed += 1;
      expect(queen.position.y).toBeGreaterThanOrEqual(top);
    }
    expect(crossed).toBeGreaterThan(0);
  });
});

describe('la pendule dans la scène', () => {
  const placed = () => {
    const clock = new TableClock();
    createScene(createPieces(new Map()), undefined, clock).updateMatrixWorld();
    return clock;
  };

  it('se tient là où elle dit être : un point y est enfoncé si le bois l’entoure', () => {
    const clock = placed();
    const wood = new Box3().setFromObject(mesh(clock, 'clock-body'));
    const size = wood.getSize(new Vector3());
    // Tournée d'un quart de tour, elle est plus profonde vers l'échiquier que large le long de lui.
    expect(size.x).toBeCloseTo(CLOCK.depth, 6);
    expect(size.z).toBeCloseTo(CLOCK.width, 6);
    for (const [x, z] of [[0.05, 0.03], [-0.05, -0.03]] as const) {
      expect(clock.depthAt(new Vector3(CLOCK.x + x, 0.001, CLOCK.z + z), 0)).toBeGreaterThan(0);
      expect(clock.depthAt(new Vector3(CLOCK.x + z * 1.7, 0.001, CLOCK.z + x), 0)).toBe(0);
      expect(clock.topUnder(new Vector3(CLOCK.x + x, 0, CLOCK.z), 0.001)).toBe(CLOCK.height);
      expect(clock.topUnder(new Vector3(CLOCK.x, 0, CLOCK.z + x), 0.0005)).toBe(0);
    }
  });

  it('montre un pan vers l’échiquier, que chaque joueur voit de sa place', () => {
    const dial = dialsOf(placed(), 'w')[0] as Object3D;
    const at = dial.getWorldPosition(new Vector3());
    const normal = new Vector3(0, 0, 1).transformDirection(dial.matrixWorld);
    expect(normal.x).toBeGreaterThan(0.8);
    for (const head of [new Vector3(0, 1.1, 0.42), new Vector3(0, 1.1, -0.42)]) {
      expect(normal.angleTo(head.sub(at))).toBeLessThan(MathUtils.degToRad(65));
    }
  });
});

describe('depthAt', () => {
  const clock = new TableClock();
  const depth = (x: number, y: number, z: number, margin = 0) =>
    clock.depthAt(new Vector3(CLOCK.x + x, y, CLOCK.z + z), margin);

  it('mesure jusqu’au bord le plus proche, et suit la pente de ses pans', () => {
    expect(depth(CLOCK.width / 2 - 0.002, 0.04, 0)).toBeCloseTo(0.002, 9);
    expect(depth(0.002 - CLOCK.width / 2, 0.04, 0)).toBeCloseTo(0.002, 9);
    expect(depth(0, CLOCK.height - 0.003, 0)).toBeCloseTo(0.003, 9);
    expect(depth(0, 0, CLOCK.depth / 2 - 0.004)).toBeCloseTo(0.004, 9);
    expect(depth(0, 0, 0.004 - CLOCK.depth / 2)).toBeCloseTo(0.004, 9);
    // À mi-hauteur, les deux pans se sont rapprochés d'autant.
    expect(depth(0, CLOCK.height / 2, (CLOCK.depth + CLOCK.ridge) / 4 - 0.001)).toBeCloseTo(0.001, 9);
    expect(depth(0, CLOCK.height / 2, (CLOCK.depth + CLOCK.ridge) / 4 + 0.001)).toBe(0);
  });

  it('suit la pendule, de quelque angle qu’on la tourne', () => {
    const turned = new TableClock();
    turned.rotation.y = Math.PI / 6;
    turned.updateMatrixWorld();
    for (const x of [-0.045, 0.02, 0.047]) {
      for (const z of [-0.05, -0.01, 0.03]) {
        const at = turned.localToWorld(new Vector3(x, 0.01, z));
        expect(turned.depthAt(at, 0.01)).toBeCloseTo(depth(x, 0.01, z, 0.01), 9);
      }
    }
  });

  it('rend 0 dehors, la grossit de la marge, et ne sent plus rien une fois masquée', () => {
    expect(depth(CLOCK.width / 2 + 0.002, 0.04, 0)).toBe(0);
    expect(depth(CLOCK.width / 2 + 0.002, 0.04, 0, 0.005)).toBeCloseTo(0.003, 9);
    expect(depth(0, CLOCK.height + 0.002, 0, 0.005)).toBeCloseTo(0.003, 9);
    expect(depth(0, -0.001, 0, 0.005)).toBe(0);
    clock.visible = false;
    expect(depth(0, 0.04, 0)).toBe(0);
    clock.visible = true;
  });
});
