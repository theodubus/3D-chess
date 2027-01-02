import { Color, SRGBColorSpace, Vector2, Vector3, Vector4 } from 'three';
import type { DecorPlan } from './plan';
import type { Fades } from './sides';

/** Ce que partagent toutes les matières d'un décor : changé une fois par image, chacune le lit. */
export type Air = ReturnType<typeof airOf>;

export function airOf({ room, nook, background, lamps, fire, pane }: DecorPlan) {
  const { r, g, b } = new Color(background).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return {
    time: { value: 0 },
    /** La lumière du feu à cet instant, sa couleur, et la part que gardent les lampes. */
    flame: { value: fire?.light ?? 0 },
    ember: { value: new Vector3().fromArray(fire?.color ?? [0, 0, 0]) },
    lamps: { value: lamps },
    room: { value: new Vector4(room.x, room.z, room.height, room.apron) },
    /** Le noir autour de la pièce, tel que l'écran le montre, et de combien le haut des murs s'y perd. */
    night: { value: new Vector3(r, g, b) },
    lid: { value: 0 },
    /** De combien se voient les murs, d'ouest en sud, puis le meuble d'angle : effacés, ils n'ont plus d'ombre au sol. */
    shown: { value: new Vector4(1, 1, 1, 1) },
    cornered: { value: 1 },
    // L'ombre du meuble d'angle tombe vers le mur.
    nook: { value: new Vector2(...(nook ? [nook.x + 0.1 * Math.sign(nook.x), nook.z + 0.1 * Math.sign(nook.z)] : [99, 99])) },
    /** Ce que le parquet verni renvoie : où est le foyer et sa force, où est la fenêtre et sa couleur. */
    hearth: { value: new Vector2(fire?.shine.x ?? 0, fire?.shine.light ?? 0) },
    paneX: { value: pane?.x ?? 0 },
    pane: { value: new Color(pane?.color).multiplyScalar(pane?.light ?? 0) },
  };
}

/** Fait suivre au sol ce qui s'efface autour de lui. */
export function shade(air: Air, { of }: Fades): void {
  air.shown.value.set(of.west.value, of.east.value, of.north.value, of.south.value);
  air.cornered.value = of.nook.value;
}
