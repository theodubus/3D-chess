import { Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import {
  type Frame,
  addFingertips,
  around,
  boundTurns,
  frameOf,
  hingeOf,
  isSkinned,
  laid,
  placed,
  readSkin,
  swing,
  turnBone,
} from './skeleton';

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const model = await loadPlayerModel();

/** Un os et son parent, tournés n'importe comment, et le repère du parent. */
function chain(): { parent: Object3D; bone: Object3D; frame: Frame } {
  const parent = new Object3D();
  parent.position.set(0.1, 0.4, -0.2);
  parent.rotation.set(0.3, -0.7, 0.2);
  const bone = new Object3D();
  bone.position.set(0, 0.3, 0.05);
  bone.rotation.set(-0.4, 0.1, 0.9);
  parent.add(bone);
  parent.updateMatrixWorld(true);
  return { parent, bone, frame: { at: parent.position.clone(), turn: parent.quaternion.clone() } };
}

function expectFrame({ at, turn }: Frame, object: Object3D): void {
  object.updateWorldMatrix(true, false);
  expect(at.distanceTo(object.getWorldPosition(new Vector3()))).toBeLessThan(1e-9);
  expect(turn.angleTo(object.getWorldQuaternion(new Quaternion()))).toBeLessThan(1e-6);
}

describe('le repère d’un os', () => {
  it('se lit dans celui de son parent, comme le fait three.js', () => {
    const { bone, frame } = chain();
    expectFrame(frameOf(bone, frame), bone);
    // Un repère vu d'un autre se compose de même.
    expectFrame(placed({ at: bone.position.clone(), turn: bone.quaternion.clone() }, frame), bone);
  });

  it('se tourne comme on le demande, sans se déplacer', () => {
    const { bone, frame } = chain();
    const before = frameOf(bone, frame).at;
    const turn = around(Y, 1.1).multiply(around(X, 0.4));
    const turned = turnBone(bone, frame, turn);

    expect(turned.turn.angleTo(turn)).toBeLessThan(1e-6);
    expect(turned.at.distanceTo(before)).toBeLessThan(1e-12);
    expectFrame(turned, bone);
  });
});

describe('swing', () => {
  it('amène l’axe de l’os où on le demande, au plus court', () => {
    const rest = around(X, 0.3);
    const along = new Vector3(0.2, -0.4, 0.7);
    const turn = swing(rest, along);
    const axis = Y.clone().applyQuaternion(rest);

    expect(Y.clone().applyQuaternion(turn).angleTo(along)).toBeLessThan(1e-6);
    // Au plus court : l'angle parcouru est celui des deux axes, rien de plus.
    expect(turn.angleTo(rest)).toBeCloseTo(axis.angleTo(along), 6);
    expect(along.length()).toBeCloseTo(Math.hypot(0.2, 0.4, 0.7), 12);
  });
});

describe('laid', () => {
  it('couche un os d’un point à un autre, son axe de pliage à lui', () => {
    const limb = { root: new Vector3(), joint: new Vector3(0, 0, -0.3), end: new Vector3(0, -0.3, -0.3) };
    const hinge = hingeOf(limb);
    expect(hinge.distanceTo(new Vector3(-1, 0, 0))).toBeLessThan(1e-12);

    const turn = laid(limb.root, limb.joint, hinge);
    expect(Y.clone().applyQuaternion(turn).distanceTo(new Vector3(0, 0, -1))).toBeLessThan(1e-9);
    expect(X.clone().applyQuaternion(turn).distanceTo(hinge)).toBeLessThan(1e-9);
  });
});

describe('le modèle des joueurs', () => {
  const skin = readSkin(model);
  const bone = (name: string) => {
    const found = model.getObjectByName(`DEF-${name}`);
    if (!found) throw new Error(`os absent : ${name}`);
    return found;
  };
  const points = (name: string) => skin.get(bone(name)) ?? [];

  it('a une maille menée par un squelette', () => {
    const skinned: string[] = [];
    model.traverse((part) => {
      if (isSkinned(part)) skinned.push(part.name);
    });
    expect(skinned).toHaveLength(2);
    expect(isSkinned(new Object3D())).toBe(false);
  });

  it('dit comment chaque os est tourné quand la maille n’est pas déformée : l’avant-bras, droit', () => {
    let bound = new Map<string, Quaternion>();
    model.traverse((part) => {
      if (isSkinned(part)) bound = boundTurns(part);
    });

    expect(bound.get('DEF-forearmR')?.angleTo(new Quaternion())).toBeLessThan(0.1);
    // Le bras, lui, s'écarte de l'épaule.
    expect(bound.get('DEF-upper_armR')?.angleTo(new Quaternion())).toBeGreaterThan(0.5);
    // Le premier os n'a pas de parent dans la maille.
    expect(bound.has('root')).toBe(false);
    expect(bound.has('DEF-hips')).toBe(true);
    // Un tour qui ne serait pas tout à fait unitaire ferait viser le bras un rien à côté.
    for (const turn of bound.values()) expect(Math.abs(turn.length() - 1)).toBeLessThan(1e-12);
  });

  it('donne assez de points de la peau pour la sentir, vus de l’os qui les mène', () => {
    const hand = points('forearmR');
    expect(hand.length).toBeGreaterThan(80);
    const { y: length } = bone('handR').position;
    for (const { x, y, z } of hand) {
      expect(Math.hypot(x, z)).toBeLessThan(0.075);
      expect(y).toBeGreaterThan(-0.05);
      expect(y).toBeLessThan(length + 0.03);
    }
    // Chaque point est seul dans son petit cube : ils ne se répètent pas.
    const apart = hand.map((at, index) => Math.min(...hand.slice(index + 1).map((other) => other.distanceTo(at)), 1));
    expect(Math.min(...apart)).toBeGreaterThan(0);
  });

  it('gagne un bout à chacun de ses dix doigts, un peu avant la fin de la peau', () => {
    const tips = addFingertips(skin, 0.004);
    expect(tips.map(({ name }) => name).sort()).toEqual(
      ['f_index', 'f_middle', 'f_pinky', 'f_ring', 'thumb'].flatMap((finger) => [`DEF-${finger}03L-tip`, `DEF-${finger}03R-tip`]).sort(),
    );
    for (const tip of tips) {
      expect(tip.position.x).toBe(0);
      expect(tip.position.y).toBeGreaterThan(0.02);
      expect(tip.position.y).toBeLessThan(0.045);
      const reach = Math.max(...(skin.get(tip.parent ?? tip) ?? []).map(({ y }) => y));
      expect(tip.position.y).toBeCloseTo(reach - 0.004, 9);
    }
    expect(tips.every(({ position }) => position.clone().cross(Z).length() > 0)).toBe(true);
  });
});
