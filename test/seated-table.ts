import { type Object3D, type Scene, Vector3 } from 'three';
import type { Position } from '../src/game/position';
import { STEP_SECONDS } from '../src/game/steps';
import { type Side, depthUnder } from '../src/scene/arm';
import { Body } from '../src/scene/body';
import { TableClock } from '../src/scene/clock';
import type { Decor } from '../src/scene/decor/decor';
import { type PieceSet, createPieces } from '../src/scene/pieces';
import { seatPlayers } from '../src/scene/players';
import { createScene, enterDecor } from '../src/scene/scene';
import { SeatedPlay } from '../src/scene/seated-play';
import { TABLE } from '../src/scene/table';

const SIDES: readonly Side[] = ['right', 'left'];

/**
 * Ce qu'un bras peut traverser : les choses, pièces en l'air comprises ; l'autre bras du même corps ; son
 * tronc et sa tête ; les bras d'en face ; le tronc et la tête d'en face.
 */
export type Kind = 'things' | 'self' | 'trunk' | 'arms' | 'rival';
export const KINDS: readonly Kind[] = ['things', 'self', 'trunk', 'arms', 'rival'];

/** La scène de la page, pendule posée et deux joueurs assis, et de quoi mesurer ce que leurs bras traversent. */
export class SeatedTable {
  readonly pieces: PieceSet;
  readonly play: SeatedPlay;
  readonly scene: Scene;
  readonly white: Body;
  readonly black: Body;
  /** Le pire vu jusqu'ici, en mètres, et à quel moment. */
  readonly worst: Record<Kind, { depth: number; at: string }>;

  constructor(model: Object3D, start: Position, decor?: Decor) {
    this.pieces = createPieces(start);
    this.play = new SeatedPlay(this.pieces);
    this.scene = createScene(this.pieces, undefined, new TableClock());
    if (decor) enterDecor(this.scene, decor);
    this.scene.add(seatPlayers(model, this.play, decor));
    this.white = this.bodyOf('white-seat');
    this.black = this.bodyOf('black-seat');
    this.worst = { things: none(), self: none(), trunk: none(), arms: none(), rival: none() };
  }

  /** Fait vivre les joueurs d'un pas. */
  live(): void {
    this.play.live(STEP_SECONDS);
  }

  /** Mesure ce que la peau des quatre bras traverse à cet instant, que `at` nomme. */
  measure(at: string): void {
    this.play.pose();
    const solid = this.pieces.solids();
    // Plus haut que tout ce qui est sur la table, pièces en l'air comprises.
    const ceiling = TABLE.height + 0.13 + Math.max(0, ...this.pieces.inAir.map(({ position }) => position.y));
    const seen = new Vector3();
    /** Un point vu de la place d'en face. */
    const across = ({ x, y, z }: Vector3) => seen.set(-x, y, -z);
    for (const [body, rival, turn] of [[this.white, this.black, 1], [this.black, this.white, -1]] as const) {
      for (const side of SIDES) {
        const other = body.coverOf(side === 'right' ? 'left' : 'right');
        const arms = SIDES.map((one) => rival.coverOf(one));
        // Ce que cette peau peut toucher, et à partir d'où : la plupart du temps, elle est loin de tout.
        const barriers: Record<Kind, { near: (center: Vector3, radius: number) => boolean; depth: (point: Vector3) => number }> = {
          things: {
            near: ({ y }, radius) => y - radius < ceiling,
            depth: ({ x, y, z }) => solid(seen.set(turn * x, y - TABLE.height, turn * z)),
          },
          self: {
            near: (center, radius) => depthUnder(other, center, radius) > 0,
            depth: (point) => depthUnder(other, point),
          },
          trunk: {
            near: (center, radius) => body.trunkNear(center, radius),
            depth: (point) => body.trunkDepthAt(point),
          },
          arms: {
            near: (center, radius) => arms.some((arm) => depthUnder(arm, across(center), radius) > 0),
            depth: (point) => Math.max(...arms.map((arm) => depthUnder(arm, across(point)))),
          },
          rival: {
            near: (center, radius) => rival.trunkNear(across(center), radius),
            depth: (point) => rival.trunkDepthAt(across(point)),
          },
        };
        let close: Kind[] = [];
        body.feel(
          side,
          (point) => {
            for (const kind of close) {
              const depth = barriers[kind].depth(point);
              if (depth <= this.worst[kind].depth) continue;
              this.worst[kind] = { depth, at: `${at}, ${turn === 1 ? 'blancs' : 'noirs'}, ${side}` };
            }
          },
          (center, radius) => {
            close = KINDS.filter((kind) => barriers[kind].near(center, radius));
            return close.length > 0;
          },
        );
      }
    }
  }

  private bodyOf(seat: string): Body {
    const body = this.scene.getObjectByName(seat)?.children.find((child) => child instanceof Body);
    if (!body) throw new Error(`personne à table : ${seat}`);
    return body;
  }
}

function none(): { depth: number; at: string } {
  return { depth: 0, at: '' };
}
