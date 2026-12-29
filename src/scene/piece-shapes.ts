import type { PieceSymbol } from 'chess.js';
import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  SphereGeometry,
  SplineCurve,
  Vector2,
} from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// Les formes se dessinent en millimètres, plus lisibles, et entrent dans la
// scène en mètres.
const MILLIMETRE = 0.001;
const AROUND = 40;

/** Des points que relie une courbe lisse : [distance à l'axe, hauteur]. */
type Curve = [number, number][];

/** Un solide tourné : ses courbes s'enchaînent, avec une arête vive entre deux. */
function turned(...curves: Curve[]): BufferGeometry {
  const profile = curves.flatMap((points) => {
    const knots = points.map(([radius, height]) => new Vector2(radius, height));
    // Deux points font un segment droit ; répéter le point commun à deux
    // courbes empêche le lissage d'y arrondir l'arête.
    return knots.length === 2 ? knots : new SplineCurve(knots).getPoints(4 * (knots.length - 1));
  });
  return new LatheGeometry(profile, AROUND);
}

/** Le socle commun, de ce rayon : le dessous, un tore, une marche. */
function foot(radius: number): Curve[] {
  return [
    [[0, 0], [radius - 0.6, 0]],
    [[radius - 0.6, 0], [radius, 1.6], [radius, 3.4], [radius - 1.4, 5.2]],
    [[radius - 1.4, 5.2], [radius - 3, 5.2]],
    [[radius - 3, 5.2], [radius - 2.6, 6.4], [radius - 3.2, 7.6]],
  ];
}

/** Une bague autour de l'axe, entre deux rayons du fût. */
function collar(inner: number, outer: number, height: number, next: number): Curve[] {
  return [
    [[inner, height], [outer - 0.5, height + 0.6]],
    [[outer - 0.5, height + 0.6], [outer, height + 1.4], [outer - 0.5, height + 2.2]],
    [[outer - 0.5, height + 2.2], [next, height + 3.2]],
  ];
}

function ball(radius: number, height: number): BufferGeometry {
  return new SphereGeometry(radius, 20, 14).translate(0, height, 0);
}

function pawn(): BufferGeometry[] {
  return [
    turned(
      ...foot(14.5),
      [[11.3, 7.6], [7.4, 12], [5.2, 19], [4.6, 27]],
      ...collar(4.6, 8.4, 27, 4.8),
      [[4.8, 30.2], [0, 32]],
    ),
    ball(7.8, 37.2),
  ];
}

function rook(): BufferGeometry[] {
  const merlons = 6;
  const turn = (2 * Math.PI) / merlons;
  const wall = new Shape();
  wall.absarc(0, 0, 13, 0, 0.62 * turn, false);
  wall.absarc(0, 0, 9, 0.62 * turn, 0, true);
  const battlements = Array.from({ length: merlons }, (_, index) =>
    new ExtrudeGeometry(wall, { depth: 5.5, bevelEnabled: false, curveSegments: 6 })
      .rotateX(-Math.PI / 2)
      .rotateY(index * turn)
      .translate(0, 46, 0),
  );
  return [
    turned(
      ...foot(17),
      [[13.8, 7.6], [10.8, 12], [9.4, 22], [9.2, 34]],
      ...collar(9.2, 12, 34, 10),
      [[10, 37.2], [13, 40]],
      [[13, 40], [13, 46]],
      [[13, 46], [9, 46]],
      [[9, 46], [9, 44]],
      [[9, 44], [0, 44]],
    ),
    ...battlements,
  ];
}

function bishop(): BufferGeometry[] {
  return [
    turned(
      ...foot(16),
      [[12.8, 7.6], [8.2, 13], [5.6, 24], [4.8, 38]],
      ...collar(4.8, 9.6, 38, 5.4),
      [[5.4, 41.2], [8.4, 47], [8.6, 51.5], [6.2, 58], [2.2, 64]],
      [[2.2, 64], [0, 64.4]],
    ),
    ball(2.6, 66),
  ];
}

function queen(): BufferGeometry[] {
  const pearls = 8;
  return [
    turned(
      ...foot(18.5),
      [[15.3, 7.6], [10, 14], [7, 28], [6, 50]],
      ...collar(6, 11.4, 50, 7),
      ...collar(7, 9.4, 53.4, 6.4),
      [[6.4, 56.6], [7.4, 63], [12.4, 74]],
      [[12.4, 74], [10.6, 74.6]],
      [[10.6, 74.6], [7, 77.4], [0, 79]],
    ),
    ...Array.from({ length: pearls }, (_, index) =>
      ball(2.1, 75)
        .translate(11, 0, 0)
        .rotateY((index * 2 * Math.PI) / pearls),
    ),
    ball(3.2, 81.4),
  ];
}

function king(): BufferGeometry[] {
  return [
    turned(
      ...foot(19.5),
      [[16.3, 7.6], [10.8, 14], [7.6, 29], [6.6, 54]],
      ...collar(6.6, 12, 54, 7.6),
      ...collar(7.6, 10, 57.4, 6.8),
      [[6.8, 60.6], [8, 67], [12, 78]],
      [[12, 78], [10.8, 79.4]],
      [[10.8, 79.4], [7, 82.4], [0, 84]],
    ),
    new BoxGeometry(3.6, 13, 3.2).translate(0, 89, 0),
    new BoxGeometry(10.5, 3.6, 3.2).translate(0, 90, 0),
  ];
}

/** Le contour de la tête du cavalier, de profil : [vers l'avant, hauteur]. */
function horseOutline(): Shape {
  const points = (curve: Curve) => curve.map(([forward, height]) => new Vector2(forward, height));
  const outline = new Path()
    .moveTo(10.5, 6)
    // Le poitrail, puis la gorge.
    .splineThru(points([[9.6, 12], [6.6, 19], [3.6, 25], [2.6, 30]]))
    // La ganache, la bouche et le menton.
    .splineThru(points([[6, 29.4], [10, 27.6], [14.5, 25]]))
    .splineThru(points([[18.4, 25.4], [20.4, 28.6], [19.4, 33.4]]))
    // Le chanfrein, jusqu'au front.
    .splineThru(points([[14.6, 41.6], [10.6, 48], [7, 53], [2.6, 55.4]]))
    // La crinière, jusqu'au garrot.
    .splineThru(points([[-4.5, 54], [-10.4, 48], [-13.4, 38.5], [-13.2, 27], [-11, 16], [-10.5, 6]]));
  return new Shape(outline.getPoints(5));
}

function knight(): BufferGeometry[] {
  const thickness = 15;
  // Un biseau plus large bouche le creux sous la ganache d'une nappe de triangles.
  const bevel = 2.8;
  const head = new ExtrudeGeometry(horseOutline(), {
    depth: thickness - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 5,
  }).translate(0, 0, bevel - thickness / 2);
  // Plus fine aux naseaux et au front, plus large à l'encolure. La pente est la
  // même partout, pour que les joues restent planes.
  const slimming = (forward: number, height: number) => 1.12 - 0.014 * forward - 0.004 * height;
  const position = head.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const scale = slimming(position.getX(index), position.getY(index));
    position.setZ(index, position.getZ(index) * scale);
  }
  const sides = [-1, 1];
  const ears = sides.map((side) =>
    new ConeGeometry(3.6, 8.5, 12)
      .scale(1, 1, 0.7)
      .rotateZ(0.15)
      .rotateX(side * 0.2)
      .translate(0.5, 56.5, side * 3),
  );
  const eyes = sides.map((side) =>
    new SphereGeometry(1.5, 12, 8)
      .scale(1, 1, 0.6)
      .translate(8, 44.5, (side * thickness * slimming(8, 44.5)) / 2),
  );
  // Un peu en arrière de l'axe : les naseaux dépassent moins du socle, et un roi ou
  // une dame passe en diagonale à côté du cavalier sans l'effleurer.
  const profile = [toCreasedNormals(head, Math.PI / 5), ...ears, ...eyes];
  for (const part of profile) part.translate(-2, 0, 0);
  return [turned(...foot(17), [[13.8, 7.6], [13.2, 9], [0, 9.6]]), ...profile];
}

const SHAPES: Record<PieceSymbol, () => BufferGeometry[]> = {
  p: pawn,
  n: knight,
  b: bishop,
  r: rook,
  q: queen,
  k: king,
};

/**
 * La forme d'une pièce, en mètres, posée à y = 0 et centrée sur son axe. Le
 * cavalier regarde vers les x positifs.
 */
export function createPieceGeometry(type: PieceSymbol): BufferGeometry {
  const parts = SHAPES[type]().map((part) => (part.index ? part.toNonIndexed() : part));
  return mergeGeometries(parts).scale(MILLIMETRE, MILLIMETRE, MILLIMETRE);
}
