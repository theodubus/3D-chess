import { Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { TableCamera } from './camera';
import { Sharpness, renderView } from './view';

function setup() {
  const renderer = { setPixelRatio: vi.fn(), setSize: vi.fn(), render: vi.fn() };
  return { renderer, scene: new Scene(), camera: new TableCamera() };
}

describe('renderView', () => {
  it('dessine la scène aux proportions de la page, sans toucher au style du canvas', () => {
    const { renderer, scene, camera } = setup();
    renderView(renderer, scene, camera, { width: 800, height: 400, pixelRatio: 1 });

    expect(renderer.setSize).toHaveBeenCalledExactlyOnceWith(800, 400, false);
    expect(renderer.render).toHaveBeenCalledExactlyOnceWith(scene, camera);
    expect(camera.aspect).toBe(2);
  });

  it.each([
    [1, 1],
    [1.5, 1.5],
    [3, 2],
  ])('borne la densité de pixels : %d donne %d', (pixelRatio, expected) => {
    const { renderer, scene, camera } = setup();
    renderView(renderer, scene, camera, { width: 800, height: 400, pixelRatio });

    expect(renderer.setPixelRatio).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it.each([
    [0, 400],
    [800, 0],
  ])('ne dessine rien dans une page sans surface : %d × %d', (width, height) => {
    const { renderer, scene, camera } = setup();
    renderView(renderer, scene, camera, { width, height, pixelRatio: 1 });

    expect(renderer.setSize).not.toHaveBeenCalled();
    expect(renderer.render).not.toHaveBeenCalled();
  });
});

describe('Sharpness', () => {
  /** Fait passer tant d'images de ce temps, en millisecondes ; combien de fois elle a perdu des points. */
  const after = (sharpness: Sharpness, frames: number, time: number) =>
    Array.from({ length: frames }, () => sharpness.after(time)).filter(Boolean).length;

  it('donne autant de points que l’écran, deux au plus, tant que les images vont vite', () => {
    const sharpness = new Sharpness();
    expect(after(sharpness, 500, 38)).toBe(0);
    expect([1, 1.5, 3].map((ratio) => sharpness.of(ratio))).toEqual([1, 1.5, 2]);
  });

  it('en perd un quart après quarante-cinq images lentes de suite, et jamais au-dessous d’un', () => {
    const sharpness = new Sharpness();
    expect(after(sharpness, 44, 39)).toBe(0);
    expect(after(sharpness, 1, 39)).toBe(1);
    expect(sharpness.of(3)).toBe(1.75);
    expect(after(sharpness, 1000, 60)).toBe(3);
    expect(sharpness.of(3)).toBe(1);
  });

  it('pardonne une image lente de temps en temps', () => {
    const sharpness = new Sharpness();
    for (let turn = 0; turn < 100; turn += 1) expect(after(sharpness, 2, 60) + after(sharpness, 1, 16)).toBe(0);
    expect(sharpness.of(2)).toBe(2);
  });
});
