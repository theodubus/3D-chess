import { Chess } from 'chess.js';
import { Group, MeshStandardMaterial, type Object3D, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { boneAt, loadPlayerModel } from '../../test/player-model';
import { positionOf } from '../game/position';
import { createPieces } from './pieces';
import { modelFinder, seatPlayers } from './players';
import { SeatedPlay } from './seated-play';

const model = await loadPlayerModel();

function seated() {
  const play = new SeatedPlay(createPieces(positionOf(new Chess())));
  const players = seatPlayers(model, play);
  play.pose();
  players.updateMatrixWorld(true);
  return { play, players };
}

function seatOf(players: Object3D, name: string): Object3D {
  const seat = players.getObjectByName(name);
  if (!seat) throw new Error(`place absente : ${name}`);
  return seat;
}

describe('modelFinder', () => {
  it('ne cherche le modèle qu’à la demande, à son adresse, et se passe de lui s’il manque', async () => {
    const scene = new Group();
    const loadAsync = vi.fn<(url: string) => Promise<{ scene: Object3D }>>().mockResolvedValue({ scene });
    const find = modelFinder({ loadAsync }, 'joueur.glb');
    expect(loadAsync).not.toHaveBeenCalled();
    expect(await find()).toBe(scene);
    expect(loadAsync.mock.calls).toEqual([['joueur.glb']]);

    loadAsync.mockRejectedValueOnce(new Error('404'));
    expect(await find()).toBeUndefined();
  });
});

describe('seatPlayers', () => {
  it('assied deux joueurs face à face, chacun sur sa chaise, et leur confie la partie', () => {
    const { play, players } = seated();
    const [white, black] = [seatOf(players, 'white-seat'), seatOf(players, 'black-seat')];

    expect(players.name).toBe('players');
    expect(play.postureOf('w')).toBeDefined();
    expect(play.postureOf('b')).toBeDefined();
    for (const seat of [white, black]) expect(seat.getObjectByName('chair')).toBeDefined();
    // Les blancs ont les z positifs ; les noirs sont leur image par un demi-tour.
    const [head, other] = [boneAt(white, 'head'), boneAt(black, 'head')];
    expect(head.z).toBeGreaterThan(0.2);
    // Ils ne respirent pas ensemble : leurs têtes diffèrent d'un ou deux centimètres.
    expect(other.distanceTo(new Vector3(-head.x, head.y, -head.z))).toBeLessThan(0.02);
  });

  it('donne à chacun la couleur de ses pièces', () => {
    const { players } = seated();
    const lightness = (name: string) => {
      const found: number[] = [];
      seatOf(players, name).traverse((part) => {
        if (!(part instanceof SkinnedMesh) || !(part.material instanceof MeshStandardMaterial)) return;
        const { name: kind, color } = part.material;
        if (kind === 'M_Main') found.push(color.getHSL({ h: 0, s: 0, l: 0 }).l);
      });
      return found;
    };

    expect(lightness('white-seat')).toHaveLength(1);
    expect(lightness('white-seat')[0]).toBeGreaterThan(0.5);
    expect(lightness('black-seat')[0]).toBeLessThan(0.1);
  });
});
