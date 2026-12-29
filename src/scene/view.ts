import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { frameTable } from './camera';

// Au-delà, un écran de téléphone coûte cher sans rien montrer de plus.
const MAX_PIXEL_RATIO = 2;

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
  camera: PerspectiveCamera,
  { width, height, pixelRatio }: ViewSize,
): void {
  if (width === 0 || height === 0) return;
  renderer.setPixelRatio(Math.min(pixelRatio, MAX_PIXEL_RATIO));
  // La feuille de style fixe la taille du canvas : le rendu ne l'écrit pas.
  renderer.setSize(width, height, false);
  frameTable(camera, width / height);
  renderer.render(scene, camera);
}
