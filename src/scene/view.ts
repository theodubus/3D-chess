import type { Scene, WebGLRenderer } from 'three';
import type { TableCamera } from './camera';

// Au-delà, un écran de téléphone coûte cher sans rien montrer de plus.
const MAX_PIXEL_RATIO = 2;

/** Une image de plus de tant de millisecondes est lente ; assez de lentes de suite, et l'image perd des points. */
const SLOW = { frame: 38, often: 45, step: 0.25 };

/**
 * Combien de points l'image donne à chaque pixel CSS : autant que l'écran, tant qu'elle se dessine assez vite. Trop lente,
 * elle en perd peu à peu, jusqu'à un : mieux vaut moins de finesse que des saccades.
 */
export class Sharpness {
  private slow = 0;
  private most = MAX_PIXEL_RATIO;

  /** Compte une image qui a pris ce temps, en millisecondes ; vrai si la suivante doit perdre des points. */
  after(frame: number): boolean {
    this.slow = Math.max(0, this.slow + (frame > SLOW.frame ? 1 : -2));
    if (this.slow < SLOW.often || this.most <= 1) return false;
    this.slow = 0;
    this.most = Math.max(1, this.most - SLOW.step);
    return true;
  }

  /** Les points à donner sur un écran qui en a tant. */
  of(pixelRatio: number): number {
    return Math.min(pixelRatio, this.most);
  }
}

/** Ce que l'affichage demande au moteur de rendu : un test en donne un faux. */
export type ViewRenderer = Pick<WebGLRenderer, 'setPixelRatio' | 'setSize' | 'render'>;

export interface ViewSize {
  width: number;
  height: number;
  pixelRatio: number;
}

/** Dessine une image de la scène à la taille donnée, en pixels CSS. */
export function renderView(
  renderer: ViewRenderer,
  scene: Scene,
  camera: TableCamera,
  { width, height, pixelRatio }: ViewSize,
): void {
  if (width === 0 || height === 0) return;
  renderer.setPixelRatio(Math.min(pixelRatio, MAX_PIXEL_RATIO));
  // La feuille de style fixe la taille du canvas : le rendu ne l'écrit pas.
  renderer.setSize(width, height, false);
  camera.resize(width / height);
  renderer.render(scene, camera);
}
