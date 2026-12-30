import type { Color } from 'chess.js';
import {
  BoxGeometry,
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { formatTime } from '../../vendor/shallowred/src/GameClock';
import type { Obstacle } from './pieces';

/**
 * La pendule, en mètres, dans le repère de l'échiquier : une tente à deux pans, posée à la gauche des
 * blancs, au milieu de ce côté : aucun des deux joueurs n'en est plus près. Les pièces prises se rangent
 * à côté d'elle.
 */
export const CLOCK = {
  x: -0.309,
  z: 0,
  width: 0.098,
  depth: 0.106,
  /** Jusqu'en haut de la bascule que frappera une main. */
  height: 0.1,
  /** La profondeur qu'auraient ses pans, prolongés jusque-là. */
  ridge: 0.012,
} as const;

/** La hauteur où s'arrêtent ses pans, et où commence la bascule. */
const ROOF = 0.088;
/** La barre qu'on frappe, un bout devant chaque joueur : sa hauteur au milieu, et de combien elle penche, en radians. */
const ROCKER = { length: 0.092, thickness: 0.005, depth: 0.01, at: 0.0945, tilt: 0.065 };
/** L'étrier qui la porte, au milieu du toit. */
const YOKE = { width: 0.01, depth: 0.012 };

const DIAL = { width: 0.092, height: 0.043, apart: 0.0455 };
/** La hauteur d'un chiffre ; le reste d'un chiffre se compte en parts de cette hauteur. */
const DIGIT = 0.031;
const GLYPH = { width: 0.42, stroke: 0.15, pitch: 0.66, colon: 0.3, dot: 0.09 };

// Les sept barres d'un chiffre, chacune d'un coin à un autre : à gauche ou à droite, puis la hauteur.
const BARS = {
  top: [0, 1, 1, 1],
  middle: [0, 0.5, 1, 0.5],
  bottom: [0, 0, 1, 0],
  upperLeft: [0, 0.5, 0, 1],
  upperRight: [1, 0.5, 1, 1],
  lowerLeft: [0, 0, 0, 0.5],
  lowerRight: [1, 0, 1, 0.5],
} as const;
type Bar = keyof typeof BARS;

/** Les barres éteintes de chaque chiffre : un huit les allume toutes. */
const UNLIT: Record<string, readonly Bar[]> = {
  '0': ['middle'],
  '1': ['top', 'middle', 'bottom', 'upperLeft', 'lowerLeft'],
  '2': ['upperLeft', 'lowerRight'],
  '3': ['upperLeft', 'lowerLeft'],
  '4': ['top', 'bottom', 'lowerLeft'],
  '5': ['upperRight', 'lowerLeft'],
  '6': ['upperRight'],
  '7': ['middle', 'bottom', 'upperLeft', 'lowerLeft'],
  '8': [],
  '9': ['lowerLeft'],
};

/** Ce que montre un cadran, selon qu'il tourne ou non : ses propres couleurs, d'où que vienne la lumière. */
const COLORS: Record<Color, Record<'running' | 'waiting', { panel: number; ink: number }>> = {
  w: {
    running: { panel: 0xfff3da, ink: 0x1d1a17 },
    waiting: { panel: 0x958a79, ink: 0x1d1a17 },
  },
  b: {
    running: { panel: 0x14110f, ink: 0xffb454 },
    waiting: { panel: 0x26211d, ink: 0xa89c8a },
  },
};

/** Le temps d'un joueur, en chiffres à sept barres. */
class Dial extends Group {
  private readonly ink = new MeshBasicMaterial();
  private readonly paint = new MeshBasicMaterial();
  private readonly digits = new Mesh(new ShapeGeometry([]), this.ink);
  private text = '';
  private running: boolean | undefined;

  constructor(private readonly color: Color) {
    super();
    this.name = `${color === 'w' ? 'white' : 'black'}-dial`;
    this.digits.name = 'digits';
    this.digits.position.z = 0.0004;
    const panel = new Mesh(new PlaneGeometry(DIAL.width, DIAL.height), this.paint);
    panel.name = 'panel';
    this.add(panel, this.digits);
  }

  /** Montre ce temps, et s'il tourne ; vrai si le cadran a changé. */
  show(text: string, running: boolean): boolean {
    if (text === this.text && running === this.running) return false;
    const { panel, ink } = COLORS[this.color][running ? 'running' : 'waiting'];
    this.paint.color.set(panel);
    this.ink.color.set(ink);
    this.running = running;
    if (text !== this.text) {
      this.text = text;
      this.digits.geometry.dispose();
      this.digits.geometry = writeTime(text);
    }
    return true;
  }
}

/** De combien la pendule est profonde à cette hauteur : ses pans se rejoignent vers le haut. */
function depthOf(height: number): number {
  return MathUtils.lerp(CLOCK.depth, CLOCK.ridge, Math.min(1, height / CLOCK.height));
}

/** Une pendule à deux temps, lisible de chez les blancs comme de chez les noirs, jusqu'à 99:59. */
export class TableClock extends Group implements Obstacle {
  private readonly dials: Record<Color, Dial>[] = [];
  private readonly rocker = createRocker();

  constructor() {
    super();
    this.name = 'clock';
    this.position.set(CLOCK.x, 0, CLOCK.z);
    this.add(createBody(), this.rocker);
    const run = (CLOCK.depth - depthOf(ROOF)) / 2;
    for (const [near, far, turn] of [
      ['w', 'b', 0],
      ['b', 'w', Math.PI],
    ] as const) {
      const side = new Group();
      side.rotation.y = turn;
      const face = new Group();
      face.position.set(0, ROOF / 2, CLOCK.depth / 2 - run / 2 + 0.0004);
      face.rotation.x = -Math.atan(run / ROOF);
      // Le temps de chacun est du côté où il est assis.
      const dials = { [near]: new Dial(near), [far]: new Dial(far) } as Record<Color, Dial>;
      dials[near].position.y = -DIAL.apart / 2;
      dials[far].position.y = DIAL.apart / 2;
      face.add(dials.w, dials.b);
      side.add(face);
      this.add(side);
      this.dials.push(dials);
    }
    this.show({ w: 0, b: 0 }, null);
  }

  /**
   * Montre le temps qui reste à chacun, en millisecondes, et lequel des deux tourne ; vrai si
   * l'image en est changée. La bascule est en bas du côté de qui vient de jouer, et y reste tant
   * que rien ne tourne.
   */
  show(remaining: Record<Color, number>, running: Color | null): boolean {
    // Tournée vers l'échiquier, elle a ses x positifs du côté des noirs.
    if (running) this.rocker.rotation.z = running === 'w' ? -ROCKER.tilt : ROCKER.tilt;
    const changes = this.dials.flatMap(({ w, b }) => [
      w.show(formatTime(remaining.w), running === 'w'),
      b.show(formatTime(remaining.b), running === 'b'),
    ]);
    return changes.includes(true);
  }

  topUnder(at: Vector3, radius: number): number {
    const { x, z } = this.seen(at);
    const beside = Math.max(Math.abs(x) - CLOCK.width / 2, 0);
    const before = Math.max(Math.abs(z) - CLOCK.depth / 2, 0);
    return this.visible && Math.hypot(beside, before) < radius ? CLOCK.height : 0;
  }

  depthAt(at: Vector3, margin: number): number {
    const { y } = at;
    if (!this.visible || y < 0) return 0;
    const { x, z } = this.seen(at);
    return Math.max(0, margin + Math.min(CLOCK.width / 2 - Math.abs(x), depthOf(y) / 2 - Math.abs(z), CLOCK.height - y));
  }

  /** Un point de la table, vu de dessus et de la pendule, qui est tournée vers qui la lit. */
  private seen({ x, z }: Vector3): { x: number; z: number } {
    const [cos, sin] = [Math.cos(this.rotation.y), Math.sin(this.rotation.y)];
    const [right, front] = [x - CLOCK.x, z - CLOCK.z];
    return { x: cos * right - sin * front, z: sin * right + cos * front };
  }
}

function createBody(): Mesh {
  const [foot, roof] = [CLOCK.depth / 2, depthOf(ROOF) / 2];
  const profile = new Shape([
    new Vector2(-foot, 0),
    new Vector2(foot, 0),
    new Vector2(roof, ROOF),
    new Vector2(-roof, ROOF),
  ]);
  const tent = new ExtrudeGeometry(profile, { depth: CLOCK.width, bevelEnabled: false });
  tent.translate(0, 0, -CLOCK.width / 2);
  tent.rotateY(Math.PI / 2);
  const yoke = new BoxGeometry(YOKE.width, CLOCK.height - ROOF, YOKE.depth).toNonIndexed();
  yoke.translate(0, (CLOCK.height + ROOF) / 2, 0);
  return createPart('clock-body', mergeGeometries([tent, yoke]), 0x3b2a20);
}

function createRocker(): Mesh {
  const rocker = createPart('clock-rocker', new BoxGeometry(ROCKER.length, ROCKER.thickness, ROCKER.depth), 0xc79a52);
  rocker.position.y = ROCKER.at;
  return rocker;
}

function createPart(name: string, geometry: BufferGeometry, color: number): Mesh {
  const part = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.5 }));
  part.name = name;
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
}

/** Un temps écrit, `4:59`, centré sur l'origine. */
function writeTime(text: string): ShapeGeometry {
  const shapes: Shape[] = [];
  let x = 0;
  for (const char of text) {
    const unlit = UNLIT[char];
    if (unlit) {
      for (const bar of Object.keys(BARS) as Bar[]) {
        if (!unlit.includes(bar)) shapes.push(barShape(x, bar));
      }
      x += GLYPH.pitch;
    } else {
      // Au milieu de l'air que laissent les chiffres d'à côté.
      const middle = x + (GLYPH.colon + GLYPH.width - GLYPH.pitch) / 2;
      for (const y of [0.28, 0.72]) {
        shapes.push(new Shape().absarc(middle, y, GLYPH.dot, 0, 2 * Math.PI));
      }
      x += GLYPH.colon;
    }
  }
  const geometry = new ShapeGeometry(shapes);
  geometry.translate(-(x - (GLYPH.pitch - GLYPH.width)) / 2, -0.5, 0);
  geometry.scale(DIGIT, DIGIT, 1);
  return geometry;
}

/** Une barre aux bouts en pointe, qui laisse un fil d'air avec ses voisines. */
function barShape(x: number, bar: Bar): Shape {
  const [fromX, fromY, toX, toY] = BARS[bar];
  const from = new Vector2(x + fromX * GLYPH.width, fromY);
  const to = new Vector2(x + toX * GLYPH.width, toY);
  const along = to.clone().sub(from).normalize();
  const across = new Vector2(-along.y, along.x).multiplyScalar(GLYPH.stroke / 2);
  const tip = along.clone().multiplyScalar(0.02);
  const shoulder = along.clone().multiplyScalar(0.02 + GLYPH.stroke / 2);
  return new Shape([
    from.clone().add(tip),
    from.clone().add(shoulder).sub(across),
    to.clone().sub(shoulder).sub(across),
    to.clone().sub(tip),
    to.clone().sub(shoulder).add(across),
    from.clone().add(shoulder).add(across),
  ]);
}
