// @vitest-environment happy-dom
import { Box3, type Object3D, Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD } from './board';
import { LIMITS, TableCamera } from './camera';
import { asidePlace } from './pieces';
import { createScene } from './scene';
import { SETTINGS, type View } from './settings';
import { TABLE, createTable } from './table';

const SCREENS: [string, number][] = [
  ['un téléphone tenu droit', 9 / 19.5],
  ['un carré', 1],
  ['un écran large', 16 / 9],
  ['un écran très large', 32 / 9],
];

/** Les coins de la boîte qui entoure cet objet, dans l'image : visibles entre -1 et 1. */
function cornersInView(object: Object3D, camera: TableCamera): Vector3[] {
  const { min, max } = new Box3().setFromObject(object);
  return [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) =>
      [min.z, max.z].map((z) => new Vector3(x, y, z).project(camera)),
    ),
  );
}

/** La table avec son échiquier et ses pièces, comme dans la scène. */
function laidTable() {
  const scene = createScene();
  scene.updateMatrixWorld();
  const find = (name: string) => {
    const object = scene.getObjectByName(name);
    if (!object) throw new Error(`objet absent de la scène : ${name}`);
    return object;
  };
  return { board: find('board'), pieces: find('pieces') };
}

/** Une caméra dans un élément de 400 pixels de haut, et de quoi l'y tourner à la main. */
function held(view?: View) {
  const element = document.createElement('div');
  vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(400);
  document.body.append(element);
  const camera = new TableCamera(view, element);
  const send = (type: string, init: PointerEventInit) => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, ...init });
    // happy-dom ne place pas l'événement dans la page, où les deux doigts se lisent.
    Object.assign(event, { pageX: init.clientX, pageY: init.clientY });
    element.dispatchEvent(event);
  };
  return {
    camera,
    element,
    /** Glisse d'autant de pixels, bouton gauche pour tourner, droit pour déplacer. */
    drag: (x: number, y: number, button = 0) => {
      const mouse = { pointerId: 1, pointerType: 'mouse', button };
      send('pointerdown', { ...mouse, clientX: 0, clientY: 0 });
      send('pointermove', { ...mouse, clientX: x, clientY: y });
      send('pointerup', { ...mouse, clientX: x, clientY: y });
    },
    /** Deux doigts, de cet écart à cet autre, dont le milieu glisse d'autant de pixels. */
    pinch: (from: number, to: number, slide = 0) => {
      const finger = (pointerId: number, clientX: number, clientY = 0) => ({
        pointerId,
        pointerType: 'touch',
        clientX,
        clientY,
      });
      send('pointerdown', finger(1, -from / 2));
      send('pointerdown', finger(2, from / 2));
      send('pointermove', finger(1, -to / 2, slide));
      send('pointermove', finger(2, to / 2, slide));
      send('pointerup', finger(1, -to / 2, slide));
      send('pointerup', finger(2, to / 2, slide));
    },
    wheel: (deltaY: number) => {
      element.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
    },
  };
}

function expectView(camera: TableCamera, view: View) {
  const { azimuth, elevation, radius, x, z } = camera.current;
  expect(azimuth).toBeCloseTo(view.azimuth, 6);
  expect(elevation).toBeCloseTo(view.elevation, 6);
  expect(radius).toBeCloseTo(view.radius, 6);
  expect(x).toBeCloseTo(view.x, 6);
  expect(z).toBeCloseTo(view.z, 6);
}

beforeEach(() => {
  document.body.replaceChildren();
});

describe('la vue de loin', () => {
  it.each(SCREENS)('montre toute la table, sans la perdre au loin : %s', (_, aspect) => {
    const camera = new TableCamera(SETTINGS.far);
    camera.resize(aspect);
    const corners = cornersInView(createTable(), camera);
    const farthest = Math.max(...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));

    expect(farthest).toBeLessThan(1);
    expect(farthest).toBeGreaterThan(0.6);
    for (const { z } of corners) expect(Math.abs(z)).toBeLessThan(1);
  });
});

describe('la vue de près, à l’ouverture', () => {
  it.each(SCREENS)('garde entier l’échiquier, pièces comprises, et le montre en grand : %s', (_, aspect) => {
    const { board } = laidTable();
    const camera = new TableCamera();
    camera.resize(aspect);
    const corners = cornersInView(board, camera);
    const farthest = Math.max(...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));

    expect(farthest).toBeLessThan(1);
    expect(farthest).toBeGreaterThan(0.7);
  });

  it.each(SCREENS)('montre aussi la première file des pièces sorties de l’échiquier : %s', (_, aspect) => {
    const camera = new TableCamera();
    camera.resize(aspect);
    for (const color of ['w', 'b'] as const) {
      for (let place = 0; place < 6; place += 1) {
        const at = asidePlace(color, place);
        at.y += TABLE.height;
        const { x, y } = at.project(camera);
        expect(Math.abs(x)).toBeLessThan(1);
        expect(Math.abs(y)).toBeLessThan(1);
      }
    }
  });

  it.each(SCREENS)('le garde entier quand on tourne autour : %s', (_, aspect) => {
    const { board } = laidTable();
    const camera = new TableCamera();
    camera.resize(aspect);
    for (let azimuth = -180; azimuth < 180; azimuth += 15) {
      camera.place({ ...SETTINGS.near, azimuth });
      for (const { x, y } of cornersInView(board, camera)) {
        expect(Math.abs(x)).toBeLessThan(1);
        expect(Math.abs(y)).toBeLessThan(1);
      }
    }
  });
});

describe('TableCamera', () => {
  it('regarde la table d’au-dessus, sans pencher l’image', () => {
    const camera = new TableCamera();
    camera.resize(1);
    const up = new Vector3(0, 1, 0).transformDirection(camera.matrixWorldInverse);

    expect(camera.position.y).toBeGreaterThan(1);
    expect(up.x).toBeCloseTo(0, 9);
    expect(up.y).toBeGreaterThan(0);
  });

  it('place la caméra à la direction demandée : 0 face aux blancs, 90 à leur droite', () => {
    const camera = new TableCamera({ azimuth: 0, elevation: 30, radius: 0.5, x: 0, z: 0 });
    expect(camera.position.x).toBeCloseTo(0, 9);
    expect(camera.position.z).toBeGreaterThan(0.5);

    camera.place({ azimuth: 90, elevation: 30, radius: 0.5, x: 0.1, z: -0.2 });
    expect(camera.position.x).toBeGreaterThan(0.5);
    expect(camera.position.z).toBeCloseTo(-0.2, 9);
  });

  it('rend sa vue, qui y ramène d’où qu’on l’ait tournée', () => {
    const view = { azimuth: -130, elevation: 61, radius: 0.7, x: 0.12, z: -0.3 };
    const { camera, drag, wheel } = held(view);
    expectView(camera, view);
    drag(120, -40);
    drag(30, 50, 2);
    wheel(-300);
    expect(camera.current.azimuth).not.toBeCloseTo(view.azimuth, 0);

    camera.place(view);
    expectView(camera, view);
  });

  it('garde son angle autour de la table jusqu’à la verticale, même arrondi au millième', () => {
    const { camera, drag } = held({ ...SETTINGS.near, azimuth: 130, elevation: 90 });
    expect(camera.current.azimuth).toBeCloseTo(130, 6);
    expect(camera.current.elevation).toBeGreaterThan(89);

    camera.place({ ...SETTINGS.near, azimuth: 130 });
    drag(0, 400);
    const { azimuth, elevation, ...rest } = camera.current;
    const rounded = (value: number) => Math.round(value * 1000) / 1000;
    camera.place({ ...rest, azimuth: rounded(azimuth), elevation: rounded(elevation) });
    expect(camera.current.azimuth).toBeCloseTo(130, 6);
    expect(camera.current.elevation).toBeCloseTo(elevation, 6);
  });

  it('garde sa vue quand l’image change de forme', () => {
    const { camera, drag } = held();
    drag(70, 20);
    const before = camera.current;
    camera.resize(9 / 19.5);
    expect(camera.aspect).toBe(9 / 19.5);
    expectView(camera, before);
    camera.resize(2);
    expectView(camera, before);
  });

  it('tourne quand on glisse, vers le côté d’où l’on tire', () => {
    const { camera, drag } = held(SETTINGS.near);
    drag(-50, 0);
    // 400 pixels font un tour.
    expect(camera.current.azimuth).toBeCloseTo(SETTINGS.near.azimuth + 45, 6);
    drag(0, 20);
    expect(camera.current.elevation).toBeCloseTo(SETTINGS.near.elevation + 18, 6);
  });

  it('s’approche à la molette et en écartant deux doigts, et s’éloigne à l’inverse', () => {
    const { camera, wheel, pinch } = held(SETTINGS.near);
    wheel(-200);
    expect(camera.current.radius).toBeLessThan(SETTINGS.near.radius);
    camera.place(SETTINGS.near);
    wheel(200);
    expect(camera.current.radius).toBeGreaterThan(SETTINGS.near.radius);

    camera.place(SETTINGS.near);
    pinch(100, 150);
    expect(camera.current.radius).toBeCloseTo(SETTINGS.near.radius / 1.5, 6);
    camera.place(SETTINGS.near);
    pinch(150, 100);
    expect(camera.current.radius).toBeCloseTo(SETTINGS.near.radius * 1.5, 6);
  });

  it('se déplace au bouton droit ou à deux doigts, sans que le point visé quitte la table', () => {
    const { camera, drag, pinch } = held({ ...SETTINGS.near, azimuth: 0 });
    drag(-40, 0, 2);
    expect(camera.current.x).toBeGreaterThan(0.01);
    expect(camera.current.z).toBeCloseTo(0, 9);
    camera.place({ ...SETTINGS.near, azimuth: 0 });
    pinch(100, 100, -40);
    expect(camera.current.z).toBeGreaterThan(0.01);

    for (const azimuth of [0, 90, 200]) {
      camera.place({ ...SETTINGS.far, azimuth });
      for (let times = 0; times < 5; times += 1) drag(-300, 0, 2);
      const { x, z } = camera.current;
      expect(Math.hypot(x, z)).toBeCloseTo(LIMITS.pan, 6);
      expect(Math.abs(x)).toBeLessThan(TABLE.width / 2);
      expect(Math.abs(z)).toBeLessThanOrEqual(TABLE.depth / 2);
    }
  });

  it('ne passe ni sous la table, ni à travers elle, ni dans les pièces, où qu’on la mène', () => {
    const top = new Box3().setFromObject(laidTable().pieces).max.y;
    const { camera, drag, wheel, pinch } = held();
    // Des gestes au hasard, toujours les mêmes : une suite de Lehmer.
    let seed = 1;
    const random = (size: number) => {
      seed = (seed * 48271) % 2147483647;
      return Math.round((seed / 2147483647 - 0.5) * 2 * size);
    };
    let lowest = Infinity;
    for (let gesture = 0; gesture < 2000; gesture += 1) {
      if (gesture % 100 === 0) camera.resize(0.4 + (gesture % 700) / 200);
      const kind = gesture % 4;
      if (kind === 0) drag(random(300), random(300));
      if (kind === 1) drag(random(300), random(300), 2);
      if (kind === 2) wheel(random(2000));
      if (kind === 3) pinch(100 + random(90), 100 + random(90), random(200));
      lowest = Math.min(lowest, camera.position.y);
      expect(camera.position.y).toBeGreaterThan(top);
    }

    expect(top).toBeGreaterThan(TABLE.height + BOARD.thickness);
    // Les gestes sont bien allés jusqu'au bout de ce qui est permis.
    expect(lowest).toBeLessThan(top + 0.05);
  });

  it('s’arrête avant de perdre la table au loin, sur tous les écrans', () => {
    const { camera, wheel } = held();
    for (const [, aspect] of SCREENS) {
      camera.resize(aspect);
      for (let times = 0; times < 20; times += 1) wheel(5000);
      expect(camera.current.radius).toBeCloseTo(LIMITS.radius, 6);
    }
  });

  it('borne aussi une vue écrite à la main', () => {
    const camera = new TableCamera({ azimuth: 10, elevation: -20, radius: 9, x: 3, z: 0 });
    expectView(camera, {
      azimuth: 10,
      elevation: LIMITS.lowest,
      radius: LIMITS.radius,
      x: LIMITS.pan,
      z: 0,
    });
  });

  it('tourne seule, à la vitesse demandée, et s’arrête à 0', () => {
    const camera = new TableCamera({ ...SETTINGS.near, azimuth: 0 });
    camera.turn(10);
    expect(camera.turning).toBe(false);
    expect(camera.current.azimuth).toBeCloseTo(0, 9);

    camera.turns = 2;
    expect(camera.turning).toBe(true);
    camera.turn(5);
    expect(Math.abs(camera.current.azimuth)).toBeCloseTo(60, 6);
    expect(camera.current.elevation).toBeCloseTo(SETTINGS.near.elevation, 6);

    camera.turns = 0;
    camera.turn(5);
    expect(camera.turning).toBe(false);
    expect(Math.abs(camera.current.azimuth)).toBeCloseTo(60, 6);
  });

  it('prévient quand elle bouge, et seulement alors', () => {
    const { camera, drag } = held();
    const moved = vi.fn();
    camera.onMove(moved);
    drag(0, 0);
    camera.place(SETTINGS.near);
    expect(moved).not.toHaveBeenCalled();
    drag(30, 0);
    expect(moved).toHaveBeenCalled();
  });

  it('ne laisse pas la page défiler sous le doigt', () => {
    expect(held().element.style.touchAction).toBe('none');
  });
});
