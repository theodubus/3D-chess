import { Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { TableCamera } from './camera';
import { renderView } from './view';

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
