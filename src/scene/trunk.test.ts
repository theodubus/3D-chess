import { type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { boneAt, loadPlayerModel, seeSkin } from '../../test/player-model';
import { Body, type Posture } from './body';
import { EASY, handAt } from './grasp';
import { MIDDLE } from './habits';
import { CHIN_REST, REST } from './seat';
import { Trunk } from './trunk';

const model = await loadPlayerModel();
const LOOKING: Posture = { ...REST, lean: 10, gaze: MIDDLE, breath: 0 };
const TRUNK = /^(hips|spine|neck|head)/;
/** Là où sortir de la peau, c'est sortir du corps : le cou donne dans les épaules, et le bassin dans les cuisses. */
const BARE = /^(spine|head)/;

describe('Trunk', () => {
  it('se rend aussi part par part, chacune où la dernière posture la met : ensemble, elles font le tronc', () => {
    const body = new Body(clone(model), {});
    const { trunkParts } = body;
    expect(trunkParts).toHaveLength(6);
    body.pose({ ...LOOKING, lean: 30 });
    let within = 0;
    seeSkin(body, (at) => {
      const inward = at.clone().add(new Vector3(0, -0.02, 0.03));
      const depth = body.trunkDepthAt(inward);
      if (depth > 0) within += 1;
      expect(Math.max(...trunkParts.map((part) => part.depth(inward)))).toBe(depth);
      expect(trunkParts.some((part) => part.near(inward, 0.01))).toBe(body.trunkNear(inward, 0.01));
    });
    expect(within).toBeGreaterThan(100);
  });

  it('suit la peau du tronc et de la tête, là où three.js la dessine, droit, penché ou tourné', () => {
    const body = new Body(clone(model), {});
    const far = handAt('right', new Vector3(-0.19, 0.8, -0.14), EASY, 0.01);
    for (const posture of [LOOKING, { ...LOOKING, left: CHIN_REST, lean: 18, breath: 1 }, { ...LOOKING, right: far }]) {
      body.pose(posture);
      const [bottom, top] = [boneAt(body, 'hips'), boneAt(body, 'head')];
      let [points, inside, bare, outside] = [0, 0, 0, 0];
      seeSkin(body, (at, bone) => {
        if (!TRUNK.test(bone)) return;
        // Vers le milieu du corps, puis à l'opposé : deux centimètres et demi dedans, autant dehors.
        const along = Math.min(1, Math.max(0, (at.y - bottom.y) / (top.y - bottom.y)));
        const inward = bottom.clone().lerp(top, along).setY(at.y).sub(at).setLength(0.025);
        points += 1;
        if (body.trunkDepthAt(at.clone().add(inward)) > 0) inside += 1;
        if (!BARE.test(bone)) return;
        bare += 1;
        if (body.trunkDepthAt(at.clone().sub(inward)) === 0) outside += 1;
      });

      expect(points).toBeGreaterThan(500);
      expect(inside / points).toBeGreaterThan(0.9);
      expect(outside / bare).toBeGreaterThan(0.9);
    }
  });

  it('dit de combien un point y entre, et rien loin de lui', () => {
    const body = new Body(clone(model), {});
    body.pose(LOOKING);
    const chest = boneAt(body, 'spine003');

    expect(body.trunkDepthAt(chest)).toBeGreaterThan(0.05);
    expect(body.trunkDepthAt(boneAt(body, 'head').add(new Vector3(0, 0.1, 0)))).toBeGreaterThan(0.02);
    expect(body.trunkDepthAt(chest.clone().add(new Vector3(0, 0, -0.4)))).toBe(0);
    // Le poing sous le menton touche la tête sans y entrer ; un point au-dessus du crâne, non.
    expect(body.trunkDepthAt(boneAt(body, 'head').add(new Vector3(0, 0.3, 0)))).toBe(0);
  });

  it('dit si une boule le touche peut-être : jamais non quand un de ses points y est', () => {
    const body = new Body(clone(model), {});
    body.pose(LOOKING);
    let missed = 0;
    for (let x = -0.3; x <= 0.3; x += 0.05) {
      for (let y = 0.4; y <= 1.4; y += 0.05) {
        for (let z = 0; z <= 0.8; z += 0.05) {
          const at = new Vector3(x, y, z);
          if (body.trunkDepthAt(at) > 0 && !body.trunkNear(at.clone().add(new Vector3(0.03, 0, 0)), 0.031)) missed += 1;
        }
      }
    }
    expect(missed).toBe(0);
    expect(body.trunkNear(new Vector3(0, 0.8, -0.2), 0.05)).toBe(false);
    expect(body.trunkNear(new Vector3(0, 0.8, -0.2), 1)).toBe(true);
  });

  it('ne connaît pas un corps dont les os ne sont nulle part, et refuse un modèle où il en manque', () => {
    const nowhere = new Map<Object3D, never>();
    expect(new Trunk(clone(model)).depthAt(new Vector3(), nowhere)).toBe(0);
    expect(new Trunk(clone(model)).near(new Vector3(), 1, nowhere)).toBe(false);
    const broken = clone(model);
    broken.traverse((part) => {
      if (part.name === 'DEF-spine002') part.name = 'autre';
    });
    expect(() => new Trunk(broken)).toThrow('os absent du modèle : spine002');
  });
});
