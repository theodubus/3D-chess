import { Chess } from 'chess.js';
import { BoxGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PointLight, type Scene, ShaderMaterial, SpotLight, Sprite, Texture, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { loadSalonModel } from '../../../test/salon';
import { positionOf } from '../../game/position';
import { createPieces } from '../pieces';
import { createScene, enterDecor } from '../scene';
import { Decor } from './decor';
import type { DecorPlan } from './plan';
import salon from './salon.json';

/** Un objet de fichier, tel que le lit three.js. */
function object(kind: string, extras: object = {}, material: MeshBasicMaterial | MeshStandardMaterial = new MeshBasicMaterial()): Mesh {
  const mesh = new Mesh(new BoxGeometry(), material);
  mesh.name = kind;
  mesh.userData = { kind, ...extras };
  return mesh;
}

/** Un autre lieu, sans feu, ni fenêtre, ni chat, ni horloge : rien n'en est écrit dans la scène. */
const CELLAR: DecorPlan = {
  room: { x: 2, z: 3, height: 2, apron: 1 },
  walls: { west: 0.1, east: 0.1, north: 0.1, south: 0.1 },
  background: '#102030',
  exposure: 1,
  ambient: 0.5,
  comfort: { lean: 5, tilt: 0, rise: 0.1 },
  lamp: { at: [0.1, 1.5, 0.2], color: '#ffffff', power: 3, angle: 0.9, penumbra: 0.5 },
  lamps: 1,
  rims: [{ at: [1, 1, 1], color: '#ff0000', power: 2, reach: 1.5 }],
  halos: [{ at: [0, 1, -2.9], side: 'north', width: 0.5, color: '#ffffff', light: 0.3 }],
};
const START = positionOf(new Chess());
const INSIDE = new Vector3(0.5, 1.2, 0.5);

describe('un décor', () => {
  it('se monte de sa seule description et de son fichier, sans toucher à la scène', () => {
    const shared = new MeshBasicMaterial({ color: 0x808080 });
    const pillow = object('cushion', { color: 'b', ease: [0, 1], span: [-10, 0] });
    const files = [object('floor', { side: 'base' }), object('surface', { side: 'north' }), object('glow', { side: 'north', gain: 0.5 }, shared), object('glow', { side: 'east', gain: 0.5 }, shared), object('halo'), object('table'), object('chair'), pillow];
    const decor = new Decor(new Group().add(...files), CELLAR);
    const pieces = createPieces(START);
    const scene = createScene(pieces);
    enterDecor(scene, decor);

    for (const name of ['floor', 'ambient-light', 'key-light', 'table-top', 'table-leg']) {
      expect(scene.children.concat(scene.getObjectByName('table')?.children ?? []).filter((child) => child.name === name && !(child instanceof Mesh && child.userData.kind)), name).toEqual([]);
    }
    expect(scene.children.some((child) => child instanceof DirectionalLight)).toBe(false);
    expect(scene.getObjectByName('table')?.children).toEqual(expect.arrayContaining([decor.table, pieces.aside]));
    expect(scene.background).toBe(decor.background);
    expect(decor.background.getHexString()).toBe('102030');
    expect(scene.environmentIntensity).toBe(0.5);

    // Deux lampes de même matière s'effacent chacune avec son mur, et chacune luit une seule fois.
    const [, , north, east] = files.map(({ material }) => material) as MeshBasicMaterial[];
    expect(north).not.toBe(east);
    expect(north?.color.r).toBeCloseTo(shared.color.r / 2);
    expect(files[0]?.material).toBeInstanceOf(ShaderMaterial);

    // Le siège des noirs a un coussin, l'autre non ; les deux ont le même fauteuil.
    expect(decor.seatOf('b').getObjectByName('cushion')).toBe(pillow);
    expect(decor.seatOf('w').getObjectByName('cushion')).toBeUndefined();
    expect(decor.seatOf('w').getObjectByName('chair')).toBeDefined();
    expect(decor.comfort).toBe(CELLAR.comfort);
    decor.live(1, INSIDE, { b: -10 });
    expect(pillow.morphTargetInfluences).toEqual([0]);
    decor.live(1, INSIDE);
    expect(pillow.morphTargetInfluences?.[0]).toBeCloseTo(1, 1);
  });

  it('efface à l’arrivée ce qu’on ne verrait pas, puis sans à-coup, et tourne ses lueurs vers l’œil', () => {
    const wall = object('surface', { side: 'north' });
    const decor = new Decor(new Group().add(wall, object('halo', {}, new MeshBasicMaterial({ map: new Texture() }))), CELLAR);
    const halo = decor.group.children.find((child) => child instanceof Sprite);
    decor.live(0, new Vector3(0, 1, -5));
    expect([wall.visible, halo?.visible]).toEqual([false, false]);
    decor.live(0.1, INSIDE);
    expect(wall.visible).toBe(true);
    expect(halo?.material.opacity).toBeCloseTo(0.35);
    const ahead = halo?.position.clone().sub(new Vector3(0, 1, -2.9));
    expect(ahead?.length()).toBeCloseTo(0.3);
    expect(ahead?.angleTo(INSIDE.clone().sub(new Vector3(0, 1, -2.9)))).toBeCloseTo(0);
  });

  it('éclaire la table d’une lampe qui fait des ombres, et les joueurs de lumières qui n’en font pas', () => {
    const { group } = new Decor(new Group(), CELLAR);
    const lamp = group.children.find((child) => child instanceof SpotLight);
    expect(lamp).toMatchObject({ castShadow: true, intensity: 3, angle: 0.9, penumbra: 0.5 });
    expect(lamp?.position.toArray()).toEqual([0.1, 1.5, 0.2]);
    expect(lamp?.target.position.toArray()).toEqual([0.1, 0, 0.2]);
    const rims = group.children.filter((child) => child instanceof PointLight);
    expect(rims).toHaveLength(1);
    expect(rims[0]).toMatchObject({ castShadow: false, intensity: 2, distance: 1.5 });
  });

  it('refuse un objet dont le côté n’existe pas', () => {
    expect(() => new Decor(new Group().add(object('surface', { side: 'plafond' })), CELLAR)).toThrow('côté inconnu : plafond');
  });
});

describe('le salon', () => {
  it('vit : son feu éclaire les joueurs, son horloge est à l’heure, son chat respire', async () => {
    const decor = new Decor(await loadSalonModel(), salon);
    const part = (name: string): Object3D => {
      const found = decor.group.getObjectByName(name);
      if (!found) throw new Error(`absent du salon : ${name}`);
      return found;
    };
    const rims = decor.group.children.filter((child) => child instanceof PointLight);
    const seen: number[] = [];
    for (let image = 0; image < 20; image += 1) {
      decor.live(0.1, INSIDE, {}, new Date(2027, 0, 2, 15, 0, 0));
      seen.push(rims[3]?.intensity ?? NaN);
    }
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.4);
    expect(rims.slice(0, 3).map(({ intensity }) => intensity)).toEqual([33.4, 7.86, 4.91]);
    expect(part('east-paint-hours').rotation.x).toBeCloseTo(Math.PI / 2);
    expect(part('east-paint-minutes').rotation.x).toBe(0);
    expect(Math.abs(part('east-paint-pendulum').rotation.x)).toBeLessThan(0.05);
    const cat = part('cat');
    expect(cat instanceof Mesh && cat.material instanceof ShaderMaterial && cat.material.uniforms.swell?.value).toBeGreaterThan(0);
    // Chaque point d'une masse dit sa couleur et sa lumière, sans quoi elle serait noire.
    for (const child of decor.group.children) {
      if (!(child instanceof Mesh) || !(child.material instanceof ShaderMaterial) || !child.material.uniforms.night || child.name === 'cat') continue;
      const { attributes } = (child as Mesh).geometry;
      expect(attributes._light, child.name).toBeDefined();
      expect(attributes.color, child.name).toMatchObject({ normalized: true });
    }
  });

  it('se photographie sans ses lueurs, ni sa suspension, et reprend sa place', async () => {
    const decor = new Decor(await loadSalonModel(), salon);
    const home = new Group().add(decor.group);
    const reflected = new Texture();
    const photograph = vi.fn((scene: Scene) => {
      const shown = new Set<string>();
      scene.traverseVisible((child) => shown.add(child instanceof Sprite ? 'lueur' : child.name));
      expect(shown).toContain('west-paint');
      expect(shown).toContain('logs');
      for (const name of ['lueur', 'lamp-dome']) expect(shown).not.toContain(name);
      return reflected;
    });
    decor.alone(photograph);
    expect(photograph).toHaveBeenCalledOnce();
    expect(decor.reflection).toBe(reflected);
    expect(decor.group.parent).toBe(home);
    expect(decor.group.getObjectByName('lamp-dome')?.visible).toBe(true);
  });
});
