// Range le salon dans le fichier que lit la page : `node scripts/salon/pack.ts <dossier>`, où sont la pièce cuite et ses modèles.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { found } from '../models/glb.ts';
import { buildLogs } from './logs.ts';
import { ModelWriter, type Piece, type Rows, type Skin } from './model.ts';
import { drawPictures } from './pictures.ts';

/** Une masse de la pièce, et sa lumière : chaque suite de nombres est écrite en base64. */
interface Mass {
  side: string;
  kind: string;
  moving?: 'pendulum' | 'hours' | 'minutes';
  count: number;
  position: string;
  uv: string;
  index: string;
}
interface Lit {
  color: string;
  light: string;
  fire: string;
  open?: string;
}
interface Solid {
  count: number;
  position: string;
  normal: string;
  uv: string;
  index: string;
  map: number;
  bump: number;
  rough: number;
  metal: number;
}
interface Pillow {
  base: number;
  ease: number[];
  position: string;
  normal: string;
  free: string;
  freeNormal: string;
}
interface Props {
  grid: number;
  uv: number;
  images: string[];
  props: { ancien: Solid[]; pied: Solid[] };
  pillows: { bases: { uv: string; index: string }[]; poses: { quinze: { blanc: [Pillow]; noir: [Pillow] } }; chairs: { quinze: [number, number] }; span: number[] };
}
interface CatMade {
  position: string;
  normal: string;
  uv: string;
  index: string;
  flow: string;
  hair: string;
  wide: number;
  map: string;
  marks: string;
  muzzle: number;
  whiskers: { position: string; index: string };
}

const [dir] = process.argv.slice(2);
if (!dir) throw new Error('le dossier de la pièce cuite est attendu');
const read = (name: string): unknown => JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8'));
const room = read('room-horloge') as { grid: number; masses: Mass[]; moods: { lampe: Lit[] } };
const props = read('props') as Props;
const cat = read('cat') as CatMade;
const skins = read('skins') as { bergere: { image: string }; cadre: { image: string }; toiles: Record<'vallee' | 'campagne' | 'cathedrale' | 'navire', string> };
const gilt = (read('frame') as { image: string }).image;
const bark = (read('bark') as { image: string }).image;
const cloths = read('cloths') as { bump: string; cloths: { name: string; image: string }[] };

const bytes = (text: string) => {
  const raw = Buffer.from(text, 'base64');
  return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
};
const shorts = (text: string) => new Int16Array(bytes(text));
const floats = (text: string) => new Float32Array(bytes(text));
const tints = (text: string) => new Uint8Array(bytes(text));
const indexOf = (text: string, count: number) => (count > 65535 ? new Uint32Array(bytes(text)) : new Uint16Array(bytes(text)));
const vec3 = (values: Rows['values'], normalized = false): Rows => ({ values, width: 3, normalized });
const uvOf = (values: Float32Array): Rows => ({ values, width: 2 });
/** Une image dessinée ou peinte se lit du bas vers le haut ; dans ce format, du haut vers le bas. */
const flipped = (values: Float32Array) => values.map((value, at) => (at % 2 ? 1 - value : value));
const linear = (hex: string) => new Color(hex).toArray();
/** Trois nombres par point, et un quatrième. */
const four = (three: Uint8Array, last: (point: number) => number): Rows => ({
  values: Uint8Array.from({ length: (three.length / 3) * 4 }, (_, at) => (at % 4 === 3 ? last((at - 3) / 4) : (three[3 * Math.floor(at / 4) + (at % 4)] ?? 0))),
  width: 4,
  normalized: true,
});

const pictures = await drawPictures();
const drawn = (name: string) => found(pictures[name], name);
/** L'image de chaque sorte de masse ; la toile de chaque mur. */
const MAPS: Record<string, string> = { floor: drawn('planks'), paper: drawn('paper'), rug: drawn('rug'), pane: drawn('outside'), glow: drawn('shade'), flame: drawn('shade'), gilt, cadre: skins.cadre.image, bergere: skins.bergere.image };
const CANVASES: Record<string, string> = { west: skins.toiles.vallee, south: skins.toiles.campagne, north: skins.toiles.cathedrale, east: skins.toiles.navire };
/** Celles dont l'image porte déjà toutes les couleurs, et celles que leur modèle déplie déjà du haut vers le bas. */
const COLORED = ['rug', 'bergere'];
const UPRIGHT = ['cadre', 'bergere'];
/** Ce qui luit, et combien de fois sa couleur : les abat-jour et les bougies, la vitre. */
const GAINS: Record<string, number> = { glow: 1.2331, flame: 1.2331, pane: 0.6 };
/** L'axe de chaque pièce de l'horloge, et où elle est le long du mur est. */
const CLOCK = { pendulum: 1.799, hours: 1.71, minutes: 1.71, along: 0.94 };
const CAT = { at: [1.695, 0.474, -1.67], turn: [0, Math.sin(-0.6), 0, Math.cos(-0.6)], lamp: [2.16, 1.44, -2.14] };

const model = new ModelWriter();
const roots: number[] = [];
const add = (piece: Piece) => roots.push(model.add(piece));

room.masses.forEach((mass, rank) => {
  const { side, kind, moving, count } = mass;
  const lit = found(room.moods.lampe[rank], `lumière de la masse ${String(rank)}`);
  const fire = tints(lit.fire);
  const light = four(tints(lit.light), (point) => fire[point] ?? 0);
  const index = indexOf(mass.index, count);
  const name = [side, kind, moving].filter(Boolean).join('-');
  if (kind === 'fur') {
    const at = 4 * cat.muzzle;
    add({
      name: 'cat',
      extras: { kind: 'cat', side, wide: cat.wide, lamp: CAT.lamp },
      at: CAT.at,
      turn: CAT.turn,
      // Le chat garde ses points à lui : la cuisson les a laissés dans leur ordre.
      attributes: {
        POSITION: vec3(floats(cat.position)),
        NORMAL: vec3(floats(cat.normal)),
        TEXCOORD_0: uvOf(floats(cat.uv)),
        _FLOW: vec3(new Int8Array(bytes(cat.flow)), true),
        _HAIR: { values: tints(cat.hair), width: 2, normalized: true },
        _LIGHT: light,
      },
      index: new Uint16Array(bytes(cat.index)),
      skin: { map: cat.map, other: cat.marks },
      children: [
        {
          name: 'whiskers',
          extras: { light: [...light.values.slice(at, at + 4)].map((value) => value / 255) },
          attributes: { POSITION: vec3(floats(cat.whiskers.position)) },
          index: new Uint16Array(bytes(cat.whiskers.index)),
        },
      ],
    });
    return;
  }
  const at = moving ? [0, CLOCK[moving], CLOCK.along] : [0, 0, 0];
  const position = shorts(mass.position).map((value, place) => value - Math.round((at[place % 3] ?? 0) * room.grid));
  const attributes: Record<string, Rows> = { POSITION: vec3(position) };
  const map = kind === 'canvas' ? CANVASES[side] : MAPS[kind];
  if (map) attributes.TEXCOORD_0 = uvOf(UPRIGHT.includes(kind) ? floats(mass.uv) : flipped(floats(mass.uv)));
  const placed = { name, at, scale: [1, 1, 1].map((one) => one / room.grid), index };
  const gain = GAINS[kind];
  if (gain !== undefined) {
    add({ ...placed, extras: { kind: 'glow', side, gain }, attributes, skin: { ...(map && { map }), unlit: true, both: true } });
    return;
  }
  if (moving === 'pendulum') {
    // Le seul laiton que la lampe de la table éclaire en direct : il luit en passant.
    const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(Float32Array.from(position), 3)).setIndex([...index]);
    shape.computeVertexNormals();
    attributes.NORMAL = vec3(shape.getAttribute('normal').array as Float32Array);
    add({ ...placed, extras: { kind: 'plain', side, hand: moving }, attributes, skin: { color: linear('#d9a650'), rough: 0.3, metal: 1 } });
    return;
  }
  const color = tints(lit.color);
  attributes.COLOR_0 = four(COLORED.includes(kind) ? color.fill(255) : color, () => 255);
  attributes._LIGHT = light;
  if (lit.open) attributes._OPEN = { values: tints(lit.open), width: 4, normalized: true };
  add({ ...placed, extras: { kind: kind === 'floor' ? 'floor' : 'surface', side, ...(moving && { hand: moving }) }, attributes, skin: map ? { map, unlit: true } : { unlit: true } });
});

/** Une forme calculée, avec ses normales et ses images s'il en faut. */
const shaped = (geometry: BufferGeometry, more: readonly string[] = []): Pick<Piece, 'attributes' | 'index'> => {
  const names: Record<string, string> = { position: 'POSITION', normal: 'NORMAL', uv: 'TEXCOORD_0', _kind: '_KIND' };
  const kept = ['position', 'normal', ...more];
  return {
    attributes: Object.fromEntries(
      kept.map((name) => {
        const { array, itemSize } = geometry.getAttribute(name);
        return [found(names[name], name), { values: array as Float32Array, width: itemSize as Rows['width'] }];
      }),
    ),
    index: found(geometry.index ?? undefined, 'triangles').array,
  };
};

// La suspension : son abat-jour émaillé, sa doublure, son ampoule, et l'air éclairé dessous. Son fil va jusqu'au plafond.
const [RIM, TALL, CEILING] = [1.62, 0.15, 2.7];
const shell = [[0.022, TALL], [0.035, TALL - 0.004], [0.06, TALL - 0.02], [0.13, TALL - 0.062], [0.185, TALL - 0.112], [0.205, 0]].map(([x, y]) => new Vector2(x, y));
const cord = CEILING - RIM - TALL;
const brass: Skin = { color: linear('#c79a52'), rough: 0.35, metal: 0.7 };
const lamp = (name: string, geometry: BufferGeometry, skin: Skin, extras: object) => {
  const turned = name === 'lip' ? geometry.rotateX(Math.PI / 2) : geometry;
  add({ name: `lamp-${name}`, extras: { side: 'lamp', ...extras }, at: [0.02, RIM, 0.01], ...shaped(turned, name === 'beam' ? ['uv'] : []), skin: { ...skin, both: name === 'dome' || name === 'lining' } });
};
lamp('dome', new LatheGeometry(shell, 56), { color: linear('#24463a'), rough: 0.35 }, { kind: 'plain' });
lamp('lining', new LatheGeometry(shell.map(({ x, y }) => new Vector2(x - 0.003, y - 0.003)), 56), { color: linear('#ffe2b4'), unlit: true }, { kind: 'glow', gain: 1.15 });
lamp('lip', new TorusGeometry(0.205, 0.0035, 8, 72), brass, { kind: 'plain' });
lamp('bulb', new SphereGeometry(0.034, 20, 14).translate(0, 0.055, 0), { color: linear('#fff2d8'), unlit: true }, { kind: 'glow', gain: 1.8 });
lamp('cord', new CylinderGeometry(0.004, 0.004, cord, 8).translate(0, TALL + cord / 2, 0), { color: linear('#120c08'), unlit: true }, { kind: 'glow', gain: 1 });
lamp('cap', new CylinderGeometry(0.018, 0.026, 0.05, 20).translate(0, TALL + 0.015, 0), brass, { kind: 'plain' });
lamp('beam', new ConeGeometry(0.72, 0.84, 64, 1, true).translate(0, -0.36, 0), {}, { kind: 'beam' });
add({ name: 'halo', extras: { kind: 'halo' }, ...shaped(new PlaneGeometry(), ['uv']), skin: { map: drawn('glare'), unlit: true } });
add({ name: 'logs', extras: { kind: 'logs', side: 'west' }, at: [-2.5, 0, 0], turn: [0, Math.SQRT1_2, 0, Math.SQRT1_2], ...shaped(buildLogs(), ['uv', '_kind']), skin: { other: bark } });

// Le mobilier des joueurs, vu de la place des blancs : le fauteuil, son dossier avancé jusqu'au coussin, la table et les deux coussins.
const { quinze: [deep, shift] } = props.pillows.chairs;
const scaled = (text: string) => Float32Array.from(shorts(text), (value) => value / props.uv);
for (const [kind, solids] of [['chair', props.props.ancien], ['table', props.props.pied]] as const) {
  solids.forEach((solid, rank) => {
    const image = (at: number) => found(props.images[at], `image ${String(at)}`);
    add({
      name: `${kind}-${String(rank)}`,
      extras: { kind },
      at: [0, 0, kind === 'chair' ? shift : 0],
      scale: [1, 1, kind === 'chair' ? deep : 1].map((one) => one / props.grid),
      attributes: { POSITION: vec3(shorts(solid.position)), NORMAL: vec3(new Int8Array(bytes(solid.normal)), true), TEXCOORD_0: uvOf(scaled(solid.uv)) },
      index: indexOf(solid.index, solid.count),
      skin: { map: image(solid.map), relief: image(solid.bump), other: image(solid.rough), metal: solid.metal },
    });
  });
}
const cloth = found(cloths.cloths.find(({ name }) => name === 'medaillon'), 'médaillon').image;
for (const [color, [pillow]] of [['w', props.pillows.poses.quinze.blanc], ['b', props.pillows.poses.quinze.noir]] as const) {
  const base = found(props.pillows.bases[pillow.base], 'coussin à plat');
  const [sunk, free] = [shorts(pillow.position), shorts(pillow.free)];
  const [to, freeTo] = [new Int8Array(bytes(pillow.normal)), new Int8Array(bytes(pillow.freeNormal))];
  add({
    name: `cushion-${color}`,
    extras: { kind: 'cushion', color, ease: pillow.ease, span: props.pillows.span },
    scale: [1, 1, 1].map((one) => one / props.grid),
    attributes: { POSITION: vec3(sunk), NORMAL: vec3(to, true), TEXCOORD_0: uvOf(scaled(base.uv)) },
    target: { POSITION: vec3(sunk.map((value, at) => (free[at] ?? 0) - value)), NORMAL: vec3(Float32Array.from(to, (value, at) => ((freeTo[at] ?? 0) - value) / 127)) },
    index: new Uint16Array(bytes(base.index)),
    skin: { map: cloth, relief: cloths.bump, rough: 0.9 },
  });
}

const out = new URL('../../src/scene/assets/salon.bin', import.meta.url);
const file = model.file(roots, 'Modèles et images sous CC0 1.0 : voir ASSETS.md de https://github.com/theodubus/3D-chess');
const packed = gzipSync(file, { level: 9 });
writeFileSync(out, packed);
console.log(`${fileURLToPath(out)} : ${String(packed.length)} octets, ${String(file.length)} une fois déplié, ${String(roots.length)} objets`);
