import { Matrix4, Quaternion, Vector3 } from 'three';

/** Deux os bout à bout, d'une racine à un bout : un bras jusqu'au poignet, un doigt. */
export interface Limb {
  root: Vector3;
  /** Le coude, ou la phalange du milieu. */
  joint: Vector3;
  end: Vector3;
}

/** La plus grande part de sa longueur qu'un membre déplie : tout droit, il claquerait. */
export const STRAIGHTEST = 0.995;

const UP = new Vector3(0, 1, 0);

/**
 * Plie deux os pour que le bout touche `target`, le coude tourné vers `pole`. Aucun os
 * ne s'étire : si la cible est trop loin, le bout s'arrête en chemin.
 */
export function bendLimb(
  root: Vector3,
  target: Vector3,
  [first, second]: readonly [number, number],
  pole: Vector3,
): Limb {
  const toward = target.clone().sub(root);
  const reach = Math.min(
    Math.max(toward.length(), Math.abs(first - second) + 1e-4),
    STRAIGHTEST * (first + second),
  );
  toward.normalize();
  const side = pole.clone().addScaledVector(toward, -pole.dot(toward)).normalize();
  const cosine = (first ** 2 + reach ** 2 - second ** 2) / (2 * first * reach);
  const sine = Math.sqrt(1 - cosine ** 2);
  return {
    root: root.clone(),
    joint: root
      .clone()
      .addScaledVector(toward, first * cosine)
      .addScaledVector(side, first * sine),
    end: root.clone().addScaledVector(toward, reach),
  };
}

/** L'orientation d'une chose qui regarde vers `forward`, les z négatifs, le haut au plus près de `up`. */
export function facing(forward: Vector3, up = UP): Quaternion {
  const back = forward.clone().negate().normalize();
  const right = up.clone().cross(back).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(right, back.clone().cross(right), back),
  );
}
