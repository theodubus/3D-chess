import values from './settings.json';

/** D'où l'on regarde l'échiquier : angles en degrés, longueurs en mètres. */
export interface View {
  /** Autour de la table : 0 du côté des blancs, 90 à leur droite. */
  azimuth: number;
  /** Au-dessus de l'horizon : 90 à la verticale. */
  elevation: number;
  /** La boule qui tient tout juste dans l'image, autour du point visé : plus petite, on est plus près. */
  radius: number;
  /** Le point visé, depuis le milieu de l'échiquier. */
  x: number;
  z: number;
}

/** D'où vient la lumière principale, en degrés comme une vue, et la force des deux. */
export interface Light {
  azimuth: number;
  elevation: number;
  key: number;
  ambient: number;
}

/** Comment une main porte une pièce ; `HAND` et ses bornes sont dans `carry.ts`. */
export interface Hand {
  /** De combien la pièce passe au-dessus de ce qu'elle survole, l'échiquier compris, en millimètres. */
  clearance: number;
  /** Le temps pour la saisir et la poser, en secondes. */
  handling: number;
  /** Combien de fois plus vite va le trajet, saisie et pose mises à part. */
  travel: number;
}

/** Ce que règle le panneau de la page, et que garde `settings.json`. */
export interface Settings {
  /** La vue du bouton « Près », celle de l'ouverture. */
  near: View;
  /** La vue du bouton « Loin ». */
  far: View;
  /** Le lent mouvement de la caméra autour de la table, en tours par minute. */
  turns: number;
  light: Light;
  /** Combien de fois plus vite vont les gestes, à la vitesse 1 des commandes. */
  speed: number;
  /** Absent des réglages copiés avant qu'il existe : le geste est alors celui de `HAND`. */
  hand?: Hand;
}

export const SETTINGS: Settings = values;
