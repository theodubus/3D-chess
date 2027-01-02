import type { Color } from 'chess.js';
import { Group, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Body } from './body';
import { createChair } from './chair';
import type { Decor } from './decor/decor';
import type { SeatedPlay } from './seated-play';

/** Ce que portent les deux joueurs : chacun a la couleur de ses pièces, et ses articulations l'autre. */
const COLORS: Record<Color, Record<string, number>> = {
  w: { M_Main: 0xd8cdb8, M_Joints: 0x6b5a48 },
  b: { M_Main: 0x2f3e46, M_Joints: 0xb08a5a },
};

/** De quoi chercher le modèle des joueurs à cette adresse, quand on le demande ; rien ne vient s'il manque. */
export function modelFinder(
  loader: { loadAsync(url: string): Promise<{ scene: Object3D }> },
  url: string,
): () => Promise<Object3D | undefined> {
  return () =>
    loader.loadAsync(url).then(
      ({ scene }) => scene,
      () => undefined,
    );
}

/** Assied deux joueurs face à face, chacun sur sa chaise ou sur le siège de ce décor, et leur confie la partie. */
export function seatPlayers(model: Object3D, play: SeatedPlay, decor?: Pick<Decor, 'comfort' | 'seatOf'>): Group {
  const players = new Group();
  players.name = 'players';
  for (const color of ['w', 'b'] as const) {
    const body = new Body(clone(model), COLORS[color], decor?.comfort);
    const seat = new Group();
    seat.name = color === 'w' ? 'white-seat' : 'black-seat';
    seat.add(decor?.seatOf(color) ?? createChair(), body);
    // Les noirs sont en face : la même place, après un demi-tour.
    if (color === 'b') seat.rotation.y = Math.PI;
    players.add(seat);
    play.seat(color, body);
  }
  return players;
}
