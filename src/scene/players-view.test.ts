import { Chess, type Color, type Piece } from 'chess.js';
import { MathUtils, type Object3D, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel, seeSkin } from '../../test/player-model';
import { SeatedTable } from '../../test/seated-table';
import { positionOf } from '../game/position';
import { TableCamera } from './camera';
import { createPieces } from './pieces';
import { SETTINGS } from './settings';

const { scene, play, white, black, pieces } = new SeatedTable(await loadPlayerModel(), positionOf(new Chess()));
play.pose();
scene.updateMatrixWorld(true);

const heads: Vector3[] = [];
const hands: Vector3[] = [];
for (const body of [white, black]) {
  seeSkin(body, (at, bone) => {
    if (bone === 'head') heads.push(at.clone());
    if (/^(hand|f_|thumb)/.test(bone)) hands.push(at.clone());
  });
}
/** Le pan de la pendule tourné vers l'échiquier : ses deux cadrans. */
const dials = ['white-dial', 'black-dial'].map((name) => scene.getObjectByName(name)?.getObjectByName('panel') as Object3D);

// Ce que laissent les boutons du bas de la page, sur un Pixel 7 et dans une fenêtre de 1280 sur 720.
const SCREENS: [string, number][] = [
  ['un téléphone', 412 / 694],
  ['un ordinateur', 1280 / 626],
];

describe.each([['Près', SETTINGS.near], ['Loin', SETTINGS.far]] as const)('la vue « %s »', (_, view) => {
  describe.each(SCREENS)('sur %s', (__, aspect) => {
    const camera = new TableCamera(view);
    camera.resize(aspect);
    const seen = (points: Vector3[]) =>
      points.filter((at) => {
        const { x, y } = at.clone().project(camera);
        return Math.max(Math.abs(x), Math.abs(y)) < 1;
      }).length / points.length;

    it('montre la tête et les mains des deux joueurs', () => {
      expect(seen(hands)).toBe(1);
      expect(seen(heads)).toBeGreaterThan(0.95);
    });

    it('montre la pendule de face, et presque rien ne la cache quand les joueurs attendent', () => {
      const caster = new Raycaster();
      caster.camera = camera;
      let [looked, hidden] = [0, 0];
      for (const dial of dials) {
        const normal = new Vector3(0, 0, 1).transformDirection(dial.matrixWorld);
        for (const x of [-0.04, -0.02, 0, 0.02, 0.04]) {
          for (const y of [-0.015, 0, 0.015]) {
            const at = dial.localToWorld(new Vector3(x, y, 0.001));
            const toward = at.clone().sub(camera.position);
            caster.set(camera.position, toward.clone().normalize());
            caster.far = toward.length() - 0.003;
            looked += 1;
            if (caster.intersectObjects([pieces, white, black], true).length > 0) hidden += 1;
            expect(seen([at])).toBe(1);
            // Plus de biais, ses chiffres se liraient mal : c'est ainsi qu'ils s'étaient perdus.
            expect(normal.angleTo(toward.negate())).toBeLessThan(MathUtils.degToRad(45));
          }
        }
      }
      // Le haut d'un pion peut en mordre un coin.
      expect(hidden / looked).toBeLessThan(0.1);
    });

    it('laisse lire les deux cadrans quand quinze pièces de chaque camp sont sorties', () => {
      const taken = (color: Color): Piece[] =>
        (['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'] as const).map((type) => ({ color, type }));
      const crowded = createPieces(new Map(), { w: taken('w'), b: taken('b') }).aside;
      crowded.position.copy(pieces.aside.position);
      crowded.updateMatrixWorld(true);
      expect(crowded.children).toHaveLength(30);
      const caster = new Raycaster();
      for (const dial of dials) {
        for (const x of [-0.04, 0, 0.04]) {
          for (const y of [-0.015, 0.015]) {
            const toward = dial.localToWorld(new Vector3(x, y, 0.001)).sub(camera.position);
            caster.set(camera.position, toward.clone().normalize());
            caster.far = toward.length();
            expect(caster.intersectObject(crowded, true)).toEqual([]);
          }
        }
      }
    });
  });
});
