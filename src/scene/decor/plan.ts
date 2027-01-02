import type { Comfort } from '../body';

/** Une lumière sans ombre, qui détache un joueur du fond et s'éteint avant l'échiquier. */
export interface Rim {
  at: number[];
  color: string;
  power: number;
  /** Où elle s'éteint, en mètres. */
  reach: number;
  /** Vrai si elle vient du feu : elle vacille avec lui. */
  fire?: boolean;
}

/** L'air qui luit autour d'une lampe ou du feu, et s'efface avec le côté de la pièce qui la porte. */
export interface Halo {
  at: number[];
  side: string;
  width: number;
  color: string;
  light: number;
}

/** Une image de flammes : son milieu le long du mur, sa profondeur, sa taille, la hauteur de son pied, son éclat. */
export interface Tongue {
  x: number;
  z: number;
  wide: number;
  tall: number;
  foot: number;
  bright: number;
}

/** Un feu de bois ; les longueurs se disent vues du foyer : x le long du mur, z vers la pièce. */
export interface FirePlan {
  color: number[];
  /** La lumière qu'il donne à la pièce, cuite à part de celle des lampes. */
  light: number;
  /** De combien il vacille, et à quelle vitesse. */
  waver: number;
  pace: number;
  /** L'éclat des braises. */
  coals: number;
  /** D'où les flammes éclairent les bûches. */
  flames: number[][];
  tongues: Tongue[];
  /** Son reflet dans le parquet : où est le foyer, et sa force. */
  shine: { x: number; light: number };
}

/**
 * Un décor tel qu'il se décrit : la scène n'en lit que cela et un fichier de modèles, où chaque objet dit sa sorte
 * (`kinds.ts`), et son côté de la pièce. Les longueurs sont en mètres, depuis le pied de la table.
 */
export interface DecorPlan {
  /** Les demi-côtés de la pièce, sa hauteur, et de combien le sol la dépasse avant de se perdre dans le noir. */
  room: { x: number; z: number; height: number; apron: number };
  /** De combien avance ce que porte chaque mur : la caméra passée derrière, il s'efface. */
  walls: { west: number; east: number; north: number; south: number };
  /** Le meuble d'angle qui cacherait la table, vu de derrière lui. */
  nook?: { x: number; z: number };
  background: string;
  exposure: number;
  /** Ce que la pièce renvoie sur les joueurs et les pièces. */
  ambient: number;
  /** Comment ses sièges laissent se tenir. */
  comfort: Comfort;
  /** La lampe au-dessus de la table, la seule qui éclaire en direct et fasse des ombres. */
  lamp: { at: number[]; color: string; power: number; angle: number; penumbra: number };
  /** La part de leur lumière que gardent les lampes de la pièce, à côté du feu. */
  lamps: number;
  rims: Rim[];
  halos: Halo[];
  fire?: FirePlan;
  /** Le reflet de la fenêtre du mur nord dans le parquet. */
  pane?: { x: number; color: string; light: number };
}
