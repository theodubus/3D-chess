import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STRAIGHTEST, bendLimb, facing } from './limb';

const DOWN = new Vector3(0, -1, 0);

describe('bendLimb', () => {
  it('touche la cible sans étirer d’os, le coude du côté demandé', () => {
    const root = new Vector3(0.2, 1, 0.6);
    const target = new Vector3(-0.1, 0.9, 0.2);
    const { joint, end } = bendLimb(root, target, [0.3, 0.26], DOWN);

    expect(end.distanceTo(target)).toBeLessThan(1e-12);
    expect(joint.distanceTo(root)).toBeCloseTo(0.3, 12);
    expect(joint.distanceTo(end)).toBeCloseTo(0.26, 12);
    expect(joint.y).toBeLessThan(0.9);
    expect(bendLimb(root, target, [0.3, 0.26], new Vector3(0, 1, 0)).joint.y).toBeGreaterThan(1);
  });

  it('plie le coude dans le plan que dit le pôle, même penché vers la cible', () => {
    const target = new Vector3(0, 0, -0.4);
    const { joint } = bendLimb(new Vector3(), target, [0.3, 0.3], new Vector3(0, -1, -5));

    expect(joint.x).toBeCloseTo(0, 12);
    expect(joint.z).toBeCloseTo(-0.2, 12);
    expect(joint.y).toBeCloseTo(-Math.sqrt(0.3 ** 2 - 0.2 ** 2), 12);
  });

  it('s’arrête en chemin quand la cible est trop loin, presque tendu', () => {
    const { joint, end } = bendLimb(new Vector3(), new Vector3(0, 0, -5), [0.3, 0.26], DOWN);

    expect(end.z).toBeCloseTo(-STRAIGHTEST * 0.56, 12);
    expect(joint.distanceTo(end)).toBeCloseTo(0.26, 12);
  });

  it('se replie au plus court quand la cible est trop près, sans rien étirer', () => {
    const { joint, end } = bendLimb(new Vector3(), new Vector3(0, 0, -0.01), [0.3, 0.26], DOWN);

    expect(end.z).toBeCloseTo(-0.0401, 12);
    expect(joint.length()).toBeCloseTo(0.3, 12);
    expect(joint.distanceTo(end)).toBeCloseTo(0.26, 12);
  });
});

describe('facing', () => {
  it('tourne l’avant, les z négatifs, vers ce qu’on lui montre, la tête droite', () => {
    const toward = new Vector3(1, -0.5, -2).normalize();
    const turn = facing(toward.clone().multiplyScalar(3));

    expect(new Vector3(0, 0, -1).applyQuaternion(turn).distanceTo(toward)).toBeLessThan(1e-12);
    expect(new Vector3(1, 0, 0).applyQuaternion(turn).y).toBeCloseTo(0, 12);
    expect(new Vector3(0, 1, 0).applyQuaternion(turn).y).toBeGreaterThan(0.8);
  });
});
