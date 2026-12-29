import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STRAIGHTEST, bendLimb, facing } from './limb';

const POLE = new Vector3(0, -1, 0);

describe('bendLimb', () => {
  it('touche la cible sans étirer d’os, le coude du côté demandé', () => {
    const root = new Vector3(0.2, 1, 0.6);
    const target = new Vector3(-0.1, 0.9, 0.2);
    const { joint, end } = bendLimb(root, target, [0.3, 0.26], POLE);

    expect(end.distanceTo(target)).toBeLessThan(1e-12);
    expect(joint.distanceTo(root)).toBeCloseTo(0.3, 12);
    expect(joint.distanceTo(end)).toBeCloseTo(0.26, 12);
    expect(joint.y).toBeLessThan(0.9);
  });

  it('s’arrête en chemin quand la cible est trop loin, presque tendu', () => {
    const { joint, end } = bendLimb(new Vector3(), new Vector3(0, 0, -5), [0.3, 0.26], POLE);

    expect(end.z).toBeCloseTo(-STRAIGHTEST * 0.56, 12);
    expect(joint.distanceTo(end)).toBeCloseTo(0.26, 12);
  });
});

describe('facing', () => {
  it('tourne l’avant, les z négatifs, vers ce qu’on lui montre', () => {
    const toward = new Vector3(1, -0.5, -2).normalize();
    const ahead = new Vector3(0, 0, -1).applyQuaternion(facing(toward));

    expect(ahead.distanceTo(toward)).toBeLessThan(1e-12);
  });
});
