import { Vector3 } from 'three';
import { BOARD } from './board';
import { TABLE } from './table';

/** Où se tient la main gauche de qui ne s'en sert pas : au bord de la table, plus loin, au menton. */
export type Place = 'edge' | 'side' | 'chin';

/** Le milieu de l'échiquier. */
export const MIDDLE = new Vector3(0, TABLE.height + BOARD.thickness, 0);
/** Le visage de l'autre joueur, vu de sa propre place. */
const FACE = new Vector3(0, 1.06, -0.4);

// Combien de temps une main reste où elle est, et un regard, en secondes : au moins, puis en plus.
const STAY = { waiting: [5, 5], thinking: [4, 5], gaze: [0.8, 1.6] } as const;
// Qui se met à réfléchir ne bouge pas aussitôt.
const SETTLE = [0.9, 1.2] as const;
// La part des fois où la main va au menton, selon qu'on réfléchit ou qu'on attend.
const CHIN = { thinking: 0.7, waiting: 0.15 };
// La part des regards qui vont au visage d'en face.
const LOOK_UP = 0.12;

/**
 * Ce que fait quelqu'un quand il ne joue pas : sa main gauche change de place, et son regard erre sur
 * l'échiquier. Rien n'y est tiré au sort pour de vrai : la même graine donne la même suite.
 */
export class Habits {
  place: Place = 'edge';
  /** Ce qu'il regarde si rien ne bouge, vu de sa place. */
  gaze = MIDDLE;
  private thinking = false;
  private hand: number;
  private look: number;
  private draws = 0;

  constructor(private readonly seed: number) {
    this.hand = this.between(STAY.waiting);
    this.look = this.between(STAY.gaze);
  }

  /**
   * Fait passer ce temps, en secondes ; `thinking` s'il réfléchit à son coup. Sa main ne change de place que si elle est
   * `free` : l'envie lui en vient à son heure, et attend ce moment.
   */
  pass(seconds: number, thinking: boolean, free = true): void {
    if (thinking && !this.thinking) this.hand = this.between(SETTLE);
    this.thinking = thinking;
    this.hand -= seconds;
    this.look -= seconds;
    if (this.hand <= 0 && free) {
      this.place = this.nextPlace();
      this.hand = this.between(STAY[thinking ? 'thinking' : 'waiting']);
    }
    if (this.look <= 0) {
      this.gaze = this.nextGaze();
      this.look = this.between(STAY.gaze);
    }
  }

  /** Il va jouer : la main quitte le menton. */
  play(): void {
    if (this.place === 'chin') this.place = 'edge';
    this.thinking = false;
  }

  private nextPlace(): Place {
    if (this.place === 'chin') return 'edge';
    if (this.draw() < CHIN[this.thinking ? 'thinking' : 'waiting']) return 'chin';
    return this.place === 'edge' ? 'side' : 'edge';
  }

  private nextGaze(): Vector3 {
    if (this.draw() < LOOK_UP) return FACE;
    const across = () => (this.draw() - 0.5) * 6 * BOARD.squareSide;
    return new Vector3(across(), MIDDLE.y, across());
  }

  private between([least, more]: readonly [number, number]): number {
    return least + more * this.draw();
  }

  /** Un nombre de 0 à 1, qui ne dépend que de la graine et du rang du tirage. */
  private draw(): number {
    this.draws += 1;
    const wave = Math.sin(12.9898 * this.draws + 78.233 * this.seed) * 43758.5453;
    return wave - Math.floor(wave);
  }
}
