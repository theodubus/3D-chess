import { WebGLRenderer } from 'three';
import { createCamera } from './scene/camera';
import { createScene } from './scene/scene';
import { renderView } from './scene/view';

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (!canvas) throw new Error('la page n’a pas de canvas #view');

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;

const scene = createScene();
const camera = createCamera();

// La scène est immobile : une image par changement de taille suffit.
new ResizeObserver(() => {
  renderView(renderer, scene, camera, {
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    pixelRatio: window.devicePixelRatio,
  });
}).observe(canvas);
