import { readFileSync } from 'node:fs';
import { Box3, MathUtils, Quaternion, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it } from 'vitest';
import { foldsOf } from '../../test/motion';
import { boneAt, boneOf, boundInverse, loadPlayerModel, piecesOf, seeSkin, wristAt } from '../../test/player-model';
import { readGlb } from '../../scripts/models/glb';
import { type HandPosture, type Side, wristOf } from './arm';
import { BOARD, BOARD_SIDE } from './board';
import { Body, MOST_LEAN, type Posture } from './body';
import { createChair } from './chair';
import { EASY, HOLDS, handAt } from './grasp';
import { CHIN_REST, REST, RETREAT, SIDE_REST, SUPPORT } from './seat';
import { isSkinned } from './skeleton';
import { TABLE } from './table';

const SIDES = ['right', 'left'] as const;
const MARK = { right: 'R', left: 'L' } as const;
const model = await loadPlayerModel();
const COLORS = { M_Main: 0x112233, M_Joints: 0x445566 };

function seated(): Body {
  return new Body(clone(model), COLORS);
}

function posture(changes: Partial<Posture> = {}): Posture {
  return { ...REST, lean: 10, gaze: new Vector3(0, 0.76, 0), breath: 0, ...changes };
}

/** La main sur un pion, au centre de la case de cette file et de cette rangée, vues du joueur. */
function onSquare(side: Side, file: number, rank: number): HandPosture {
  const side55 = BOARD.squareSide;
  const at = new Vector3((file - 3.5) * side55, TABLE.height + BOARD.thickness + 0.037, (3.5 - rank) * side55);
  return handAt(side, at, EASY, 0.01);
}

/** Au repos dans un siège où l'on s'adosse : les mains posées n'y retiennent plus le dos. */
function easy(): Posture {
  const lean = -22;
  return posture({ lean, right: { ...REST.right, lean }, left: { ...REST.left, lean } });
}

/** Le milieu entre le bout du pouce et celui de l'index. */
function pinchOf(body: Body, side: Side): Vector3 {
  const mark = MARK[side];
  return boneAt(body, `thumb03${mark}-tip`).lerp(boneAt(body, `f_index03${mark}-tip`), 0.5);
}

describe('Body', () => {
  it('pince juste où on le demande, de chaque main, sur les soixante-quatre cases', () => {
    const body = seated();
    for (const side of SIDES) {
      for (let square = 0; square < 64; square += 1) {
        const hand = onSquare(side, square % 8, Math.floor(square / 8));
        body.pose(posture({ [side]: hand }));
        expect(pinchOf(body, side).distanceTo(hand.grip)).toBeLessThan(1e-6);
      }
    }
  });

  it('pince encore juste quand la main plonge ou s’aplatit, fermée sur la pièce comme ouverte autour d’elle', () => {
    // Deux millimètres : exprès, une main plate écarte l'index, et une main raide le pouce. Le pouce, le plus court, n'arrivait
    // pas jusqu'à la pièce d'une main raide : elle passait à cinq millimètres de l'endroit demandé.
    const body = seated();
    for (const side of SIDES) {
      for (const { radius } of Object.values(HOLDS)) {
        for (const dive of [0.25, 0.5, 0.95, 1.2]) {
          for (const open of [0, 1]) {
            const hand = handAt(side, new Vector3(0.05, 0.8, 0.05), { ...EASY, dive }, radius, open);
            body.pose(posture({ [side]: hand }));
            expect(pinchOf(body, side).distanceTo(hand.grip), `${side}, ${String(dive)}`).toBeLessThan(0.002);
          }
        }
      }
    }
  });

  it('dit où sera le poignet d’une main qui pince, à un demi-centimètre près, sans la poser', () => {
    const body = seated();
    for (const side of SIDES) {
      for (const grasp of [EASY, { dive: 0.25, yaw: 1.1, elbow: 0 }, { dive: 1.2, yaw: -0.7, elbow: 0 }]) {
        const hand = handAt(side, new Vector3(0.05, 0.8, 0.05), grasp, 0.01);
        body.pose(posture({ [side]: hand }));
        expect(wristOf(side, hand).distanceTo(boneAt(body, `hand${MARK[side]}`))).toBeLessThan(0.0055);
      }
    }
  });

  it('n’étire aucun os, même quand la main ne peut pas atteindre ce qu’elle cherche', () => {
    const body = seated();
    const lengths = () =>
      SIDES.flatMap((side) => {
        const elbow = boneAt(body, `forearm${MARK[side]}`);
        return [boneAt(body, `upper_arm${MARK[side]}`), boneAt(body, `hand${MARK[side]}`)].map((at) =>
          at.distanceTo(elbow),
        );
      });
    body.pose(posture());
    const rest = lengths();
    for (const grip of [new Vector3(-0.19, 0.8, -0.19), new Vector3(0, 0.8, -2)]) {
      body.pose(posture({ right: { ...onSquare('right', 4, 4), grip } }));
      lengths().forEach((length, index) => {
        expect(length).toBeCloseTo(rest[index] ?? 0, 6);
      });
    }
  });

  it('se penche plus pour aller plus loin, et se soulève alors de sa chaise', () => {
    const body = seated();
    const leans = [0, 2, 4, 6, 7].map((rank) => body.leanOf(posture({ right: onSquare('right', 3, rank) })));

    expect(leans).toEqual([...leans].sort((one, other) => one - other));
    expect(leans[0]).toBeLessThan(13);
    expect(leans.at(-1)).toBeGreaterThan(30);
    expect(leans.at(-1)).toBeLessThan(MOST_LEAN);
    body.pose(posture());
    const seat = boneAt(body, 'hips');
    body.pose(posture({ right: onSquare('right', 3, 7) }));
    expect(boneAt(body, 'hips').y).toBeGreaterThan(seat.y + 0.04);
  });

  it('baisse la tête à mesure qu’il se penche, sans jamais la remonter', () => {
    // Avant T-0042, elle descendait de quarante millimètres, puis remontait de vingt-six quand il quittait sa chaise.
    const body = seated();
    let before = Infinity;
    for (let lean = 10; lean <= MOST_LEAN; lean += 1) {
      body.pose(posture({ lean }));
      const { y } = boneAt(body, 'head');
      expect(y - before, `le dos à ${String(lean)} degrés`).toBeLessThan(0.001);
      before = y;
    }
  });

  it('reste penché autant qu’une main le demande, et plus si l’autre va plus loin', () => {
    const body = seated();
    const near = onSquare('right', 4, 1);
    const alone = body.leanOf(posture({ right: near }));
    expect(alone).toBeLessThan(20);
    expect(body.leanOf(posture({ right: { ...near, lean: 26 } }))).toBe(26);
    expect(body.leanOf(posture({ right: near, left: { ...REST.left, lean: 26 } }))).toBe(26);
    expect(body.leanOf(posture({ right: { ...near, lean: 5 } }))).toBe(alone);
    const far = onSquare('right', 3, 7);
    expect(body.leanOf(posture({ right: far, left: { ...REST.left, lean: 26 } }))).toBe(body.leanOf(posture({ right: far })));
  });

  it('tourne le buste de plus si une main le demande, vers la gauche, sans que les mains bougent', () => {
    const body = seated();
    const hand = onSquare('right', 4, 2);
    /** De combien les épaules tournent, vues d'en haut, en radians. */
    const shoulders = (twist: number) => {
      body.pose(posture({ right: { ...hand, twist } }));
      expect(pinchOf(body, 'right').distanceTo(hand.grip)).toBeLessThan(0.001);
      const { x, z } = boneAt(body, 'upper_armR').sub(boneAt(body, 'upper_armL'));
      return Math.atan2(-z, x);
    };
    const straight = shoulders(0);
    expect(shoulders(0.3) - straight).toBeGreaterThan(0.2);
    expect(shoulders(-0.3) - straight).toBeLessThan(-0.2);
    // Le dos se penche en conséquence, et l'angle du poignet le sait.
    const asked = posture({ right: { ...hand, twist: 0.3 } });
    expect(body.leanOf(asked)).not.toBeCloseTo(body.leanOf(posture({ right: hand })), 3);
    const [strain] = body.strainsFor(asked, 'right', [hand.elbow]);
    body.attempt(asked);
    expect(strain).toBeCloseTo(body.strainOf('right'), 9);
  });

  it('dit l’angle d’un poignet et la pente du dos sans rien bouger', () => {
    const body = seated();
    body.pose(posture());
    const places = () => ['spine003', 'upper_armR', 'handR', 'f_index03R-tip'].map((bone) => boneAt(body, bone).toArray());
    const before = places();
    const asked = posture({ right: onSquare('right', 2, 6) });
    body.leanOf(asked);
    body.strainsFor(asked, 'right', [-0.5, 0]);
    expect(places()).toEqual(before);
  });

  it('ne tord pas le bras à l’épaule : il tourne au plus court depuis la pose du modèle', () => {
    const body = seated();
    const bound = clone(model);
    // Sans animation, la maille n'est pas déformée : c'est la pose d'où l'on mesure.
    bound.traverse((part) => {
      if ('skeleton' in part) (part as { skeleton: { pose(): void } }).skeleton.pose();
    });
    const rest = bound.getObjectByName('DEF-upper_armR')?.quaternion.clone();
    for (const [file, rank] of [[6, 2], [1, 7], [7, 0]] as const) {
      body.pose(posture({ right: onSquare('right', file, rank) }));
      const now = body.getObjectByName('DEF-upper_armR')?.quaternion.clone();
      const turn = now?.multiply(rest?.clone().invert() ?? new Quaternion()) ?? new Quaternion();
      // Une rotation au plus court a son axe à angle droit de l'os, donc aucune part autour de lui.
      const along = new Vector3(0, 1, 0).applyQuaternion(rest ?? new Quaternion());
      const twist = 2 * Math.atan2(new Vector3(turn.x, turn.y, turn.z).dot(along), turn.w);
      expect(Math.abs(MathUtils.radToDeg(MathUtils.euclideanModulo(twist + Math.PI, 2 * Math.PI) - Math.PI))).toBeLessThan(0.01);
    }
  });

  it('garde les coudes au-dessus de la table, et devant le dos au repos', () => {
    const body = seated();
    for (let square = 0; square < 64; square += 1) {
      body.pose(posture({ right: onSquare('right', square % 8, Math.floor(square / 8)), left: SUPPORT.left }));
      for (const side of SIDES) {
        const elbow = boneAt(body, `forearm${MARK[side]}`);
        if (elbow.z < TABLE.depth / 2) expect(elbow.y).toBeGreaterThan(TABLE.height + 0.055);
      }
    }
    body.pose(posture());
    for (const side of SIDES) {
      // Le joueur regarde vers les z négatifs : derrière lui, z grandit.
      expect(boneAt(body, `forearm${MARK[side]}`).z).toBeLessThan(boneAt(body, 'spine003').z);
    }
  });

  it('garde le coude gauche derrière, au-dessus de la table, quand le dos se penche sur une main posée', () => {
    const body = seated();
    for (const left of [SIDE_REST, SUPPORT.left]) {
      let before: Vector3 | undefined;
      // Du repos au plus loin où il se penche, par quarts de degré : moins qu'il n'en passe en une image.
      for (let lean = 10; lean <= 50; lean += 0.25) {
        body.pose(posture({ left, lean }));
        const elbow = boneAt(body, 'forearmL');
        // À un centimètre près, le coude suit : il ne bascule jamais d'un côté à l'autre du bras.
        if (before) expect(elbow.distanceTo(before), `le dos à ${String(lean)} degrés`).toBeLessThan(0.01);
        before = elbow;
        let through = 0;
        body.feel('left', ({ x, y, z }) => {
          const within = Math.min(TABLE.width / 2 - Math.abs(x), TABLE.depth / 2 - Math.abs(z));
          through = Math.max(through, Math.min(within, TABLE.height - y, y - TABLE.height + TABLE.topThickness));
        });
        expect(through, `le dos à ${String(lean)} degrés`).toBeLessThan(0.003);
      }
    }
  });

  it('garde le coude d’une main posée plus bas que son épaule, et son poignet droit, où que joue l’autre', () => {
    // Avant T-0042, la main s'appuyait trop près du corps : penché au-dessus d'elle, il avait le coude jusqu'à sept
    // centimètres plus haut que l'épaule, et le poignet cassé à soixante-sept degrés.
    const body = seated();
    for (const [side, other] of [['left', 'right'], ['right', 'left']] as const) {
      for (let square = 0; square < 64; square += 1) {
        body.pose(posture({ [other]: onSquare(other, square % 8, Math.floor(square / 8)), [side]: SUPPORT[side] }));
        const [shoulder, elbow] = ['upper_arm', 'forearm'].map((bone) => boneAt(body, `${bone}${MARK[side]}`));
        expect(elbow?.y, `${side}, ${String(square)}`).toBeLessThan((shoulder?.y ?? 0) - 0.02);
        expect(wristAt(body, side), `${side}, ${String(square)}`).toBeLessThan(45);
      }
    }
  });

  it('est assis sur la chaise, les pieds au sol, et ne traverse ni la table, ni l’échiquier', () => {
    const body = seated();
    const postures = [
      posture(),
      posture(SUPPORT),
      posture({ right: onSquare('right', 0, 7), left: SUPPORT.left }),
      posture({ right: SUPPORT.right, left: onSquare('left', 7, 7) }),
    ];
    postures.forEach((one, index) => {
      body.pose(one);
      let feet = Infinity;
      let seat = Infinity;
      let through = 0;
      seeSkin(body, ({ x, y, z }, bone) => {
        feet = Math.min(feet, y);
        if (/hips|thigh/.test(bone)) seat = Math.min(seat, y);
        const within = Math.min(TABLE.width / 2 - Math.abs(x), TABLE.depth / 2 - Math.abs(z));
        const inTable = Math.min(within, TABLE.height - y, y - TABLE.height + TABLE.topThickness);
        const onBoard = BOARD_SIDE / 2 - Math.max(Math.abs(x), Math.abs(z));
        const inBoard = Math.min(onBoard, TABLE.height + BOARD.thickness - y, y - TABLE.height);
        through = Math.max(through, inTable, inBoard);
      });
      expect(Math.abs(feet)).toBeLessThan(0.004);
      expect(through).toBeLessThan(0.003);
      const chair = createChair().children[0];
      if (index === 0) expect(Math.abs(seat - (chair?.position.y ?? 0) - 0.0175)).toBeLessThan(0.006);
    });
  });

  it('pose ses mains sur le bas de la paume et le bout des doigts, sans que le creux touche', () => {
    const body = seated();
    for (const [place, hands] of Object.entries({ REST, SUPPORT, SIDE_REST: { ...REST, left: SIDE_REST }, RETREAT })) {
      body.pose(posture(hands));
      for (const side of SIDES) {
        const wrist = boneAt(body, `hand${MARK[side]}`);
        const ahead = new Vector3(0, 0, -1).applyQuaternion(hands[side].turn).setY(0).normalize();
        /** À quelle hauteur au-dessus de la table descend chaque part de la main, en millimètres. */
        const low = new Map<string, number>();
        seeSkin(body, (at, bone) => {
          const part = /^(hand|thumb|f_[a-z]+)(\d*)([LR])$/.exec(bone);
          if (part?.[3] !== MARK[side]) return;
          // Au-delà du bord, il n'y a pas de bois à toucher.
          if (Math.abs(at.x) > TABLE.width / 2 || Math.abs(at.z) > TABLE.depth / 2) return;
          const along = at.clone().sub(wrist).dot(ahead);
          // La paume commence au poignet, et finit neuf centimètres plus loin, où commencent les doigts.
          const palm = along < 0.052 ? 'bas de la paume' : along < 0.09 ? 'creux' : 'jointures';
          // Le coussinet du pouce porte la main, et s'avance sous elle de plus de cinq centimètres : il n'est pas le creux.
          const pad = bone.startsWith('thumb01') && palm !== 'bas de la paume';
          const name = pad ? 'coussinet' : part[1] === 'hand' || bone.startsWith('thumb01') ? palm : `${part[1] ?? ''}${part[2] ?? ''}`;
          low.set(name, Math.min(low.get(name) ?? Infinity, 1000 * (at.y - TABLE.height)));
        });

        // Rien n'entre dans la table, au dixième de millimètre près.
        for (const [name, height] of low) expect(height, `${place}, ${side}, ${name}`).toBeGreaterThan(-0.1);
        // La main qui se retire n'a plus le pouce au-dessus de la table.
        const thumb = place === 'RETREAT' ? [] : ['thumb03'];
        for (const name of ['bas de la paume', ...thumb, 'f_index03', 'f_middle03', 'f_ring03', 'f_pinky03']) {
          expect(low.get(name), `${place}, ${side}, ${name}`).toBeLessThan(2);
        }
        expect(low.get('creux'), `${place}, ${side}`).toBeGreaterThan(5);
      }
    }
  });

  it('pose des mains au repos : le pouce allongé à côté, les doigts à peine pliés', () => {
    // La position de fonction de la main, au milieu de ce que plie chaque articulation (Norkin et Levangie, 1992, cités par
    // « Biomechanics of the hand », OUHSC) : quarante-cinq degrés à la base des doigts, trente à quarante-cinq au premier pli,
    // dix à vingt au second ; dix et cinq au pouce, écarté à moitié. Une main posée se plie au plus autant ; dix degrés de
    // marge au pouce, dont le bout descend jusqu'au bois. Avant T-0040 : 109 et 106 au pouce, 78 au petit doigt.
    const most = { thumb: [45, 20, 15], f_index: [45, 45, 20], f_middle: [45, 45, 20], f_ring: [45, 45, 20], f_pinky: [45, 45, 20] };
    const body = seated();
    for (const [place, hands] of Object.entries({ REST, SUPPORT, SIDE_REST: { ...REST, left: SIDE_REST }, RETREAT })) {
      body.pose(posture(hands));
      for (const side of SIDES) {
        for (const [finger, limits] of Object.entries(most)) {
          foldsOf(body, finger, side).forEach((fold, joint) => {
            expect(fold, `${place}, ${side}, ${finger}, ${String(joint)}`).toBeLessThan(limits[joint] ?? 0);
          });
        }
      }
    }
  });

  it('tourne le pouce d’une main posée vers les autres doigts, et l’en écarte : sa pulpe ne regarde pas la table comme la leur', () => {
    // Dans la pose du modèle, la pulpe du pouce est à soixante-dix-huit degrés de celle des doigts, et une vraie en est à
    // quatre-vingt-dix quand le pouce reste dans le plan de la paume (Bunnell, lu par un résumé de recherche). Avant T-0044 :
    // trente-sept à trente-neuf, écarté de vingt-six, et Théo y voyait un doigt.
    const body = seated();
    for (const [place, hands] of Object.entries({ REST, SUPPORT, SIDE_REST: { ...REST, left: SIDE_REST }, RETREAT })) {
      body.pose(posture(hands));
      body.updateMatrixWorld(true);
      for (const side of SIDES) {
        const axis = (bone: string, column: number) => new Vector3().setFromMatrixColumn(boneOf(body, `${bone}${MARK[side]}`).matrixWorld, column);
        for (const bone of ['thumb01', 'thumb02', 'thumb03']) {
          // La pulpe est du côté des z positifs d'un os ; vue le long du pouce, contre celle du majeur.
          const [thumb, finger] = [axis(bone, 2), axis('f_middle01', 2)].map((pulp) => pulp.projectOnPlane(axis(bone, 1)));
          const turned = MathUtils.radToDeg(thumb?.angleTo(finger ?? thumb) ?? NaN);
          expect(turned, `${place}, ${side}, ${bone}`).toBeGreaterThan(50);
          expect(turned, `${place}, ${side}, ${bone}`).toBeLessThan(90);
        }
        expect(foldsOf(body, 'thumb', side)[0], `${place}, ${side}`).toBeGreaterThan(30);
      }
    }
  });

  it('a les doigts d’une vraie main : inégaux, le petit bien plus court, et le pouce au-dessous du majeur', () => {
    // De la première articulation au bout, en part du majeur, entre la plus courte et la plus longue de quatre mains : trois
    // modèles libres mesurés d'une articulation à l'autre, et des moyennes d'adultes (T-0047). Le modèle d'origine donnait 99,
    // 95 et 89 aux trois autres doigts, et 82 au pouce.
    const like = { f_index: [0.87, 0.94], f_ring: [0.86, 0.96], f_pinky: [0.66, 0.8], thumb: [0.56, 0.73] };
    const body = seated();
    for (const mark of Object.values(MARK)) {
      const long = (name: string) => boneOf(body, name).position.length();
      // Un doigt se mesure de sa première articulation ; le pouce, du premier anneau qu'on voit.
      const lengthOf = (finger: string) =>
        (finger === 'thumb' ? 0 : long(`${finger}02${mark}`)) + long(`${finger}03${mark}`) + long(`${finger}03${mark}-tip`);
      for (const [finger, [least = NaN, most = NaN]] of Object.entries(like)) {
        const share = lengthOf(finger) / lengthOf('f_middle');
        expect(share, `${finger}, ${mark}`).toBeGreaterThan(least);
        expect(share, `${finger}, ${mark}`).toBeLessThan(most);
      }
      // Les bases des doigts font un arc, et le pouce naît plus loin du poignet : 44 millimètres dans la main de WebXR.
      const ahead = (finger: string) => 1000 * boneOf(body, `${finger}01${mark}`).position.y;
      expect(ahead('f_middle') - ahead('f_pinky')).toBeGreaterThan(15);
      expect(ahead('thumb')).toBeGreaterThan(33);
    }
  });

  it('a un coussinet à la base du pouce, sous la paume', () => {
    // À mi-longueur du premier os du pouce, du côté de la paume : quatorze millimètres dans le modèle d'origine, qui y était
    // droit, vingt-trois maintenant.
    const shells = piecesOf(model).filter(({ material }) => material === 'M_Main').flatMap(({ points }) => points);
    for (const [mark, palm] of [['R', 1], ['L', -1]] as const) {
      const inverse = boundInverse(model, `thumb01${mark}`);
      const next = new Vector3().setFromMatrixPosition(boundInverse(model, `thumb02${mark}`).clone().invert()).applyMatrix4(inverse);
      const swells = shells
        .map((point) => point.clone().applyMatrix4(inverse))
        .filter(({ x, y, z }) => Math.abs(y - next.y / 2) < 0.005 && palm * x > 0 && Math.abs(z) < 0.3 * palm * x && palm * x < 0.05)
        .map(({ x }) => 1000 * palm * x);
      expect(Math.max(...swells), mark).toBeGreaterThan(20);
    }
  });

  it('a des pouces plus larges d’un cinquième au moins que chacun de ses doigts, au bout', () => {
    // Sur de vraies mains, un quart environ de plus que l'index à la dernière articulation. Le modèle d'origine donnait au
    // pouce la largeur du majeur.
    const body = seated();
    const widths = new Map<string, [least: number, most: number]>();
    body.traverse((part) => {
      if (!isSkinned(part)) return;
      const { position, skinIndex, skinWeight } = part.geometry.attributes;
      if (!position || !skinIndex || !skinWeight) throw new Error('maille sans squelette');
      for (let vertex = 0; vertex < position.count; vertex += 1) {
        // Au bout d'un doigt, un seul os mène la peau.
        const index = skinIndex.getX(vertex);
        const [bone, inverse] = [part.skeleton.bones[index], part.skeleton.boneInverses[index]];
        if (!bone || !inverse || skinWeight.getX(vertex) < 0.99) continue;
        const { x } = new Vector3().fromBufferAttribute(position, vertex).applyMatrix4(inverse);
        const [least, most] = widths.get(bone.name) ?? [Infinity, -Infinity];
        widths.set(bone.name, [Math.min(least, x), Math.max(most, x)]);
      }
    });
    const widthOf = (bone: string) => {
      const [least, most] = widths.get(`DEF-${bone}`) ?? [NaN, NaN];
      return 1000 * (most - least);
    };
    for (const mark of Object.values(MARK)) {
      for (const finger of ['f_index', 'f_middle', 'f_ring', 'f_pinky']) {
        expect(widthOf(`thumb03${mark}`) / widthOf(`${finger}03${mark}`), `${finger}, ${mark}`).toBeGreaterThan(1.2);
      }
    }
  });

  it('a ses anneaux bruns là où ses doigts se plient, pouces compris', () => {
    // Le modèle d'origine mettait ceux du pouce à douze et huit millimètres au-delà de ses articulations, et Théo a vu le
    // premier « au début de la première phalange ». Ceux des quatre autres doigts en sont tous à moins de quatre.
    const pieces = piecesOf(model);
    const bones = ['thumb02', 'thumb03', ...['f_index', 'f_middle', 'f_ring', 'f_pinky'].flatMap((finger) => ['01', '02', '03'].map((rank) => finger + rank))];
    const rings = new Set<unknown>();
    for (const bone of Object.values(MARK).flatMap((mark) => bones.map((name) => name + mark))) {
      const inverse = boundInverse(model, bone);
      const seen = pieces.map(({ material, points }) => {
        const box = new Box3().setFromPoints(points.map((point) => point.clone().applyMatrix4(inverse).multiplyScalar(1000)));
        return { material, points, box, center: box.getCenter(new Vector3()) };
      });
      const nearest = (material: string, from: Vector3) =>
        seen.filter((piece) => piece.material === material).sort((one, two) => one.center.distanceTo(from) - two.center.distanceTo(from))[0];

      const ring = nearest('M_Joints', new Vector3());
      rings.add(ring?.points);
      expect(Math.abs(ring?.center.y ?? NaN), bone).toBeLessThan(4);
      // L'anneau est ce que les coques claires laissent voir de sa boule : celle qui suit commence donc là aussi.
      const shell = nearest('M_Main', new Vector3(0, 20, 0));
      expect(shell?.box.min.y, bone).toBeGreaterThan(0);
      expect(shell?.box.min.y, bone).toBeLessThan(7);
    }
    expect(rings.size).toBe(28);
  });

  it('ne plie aucun doigt plus qu’une vraie main, qu’elle tienne une pièce, s’ouvre pour la prendre ou porte le menton', () => {
    // Cinquante degrés au premier pli du pouce et quatre-vingts au second (AAOS), cent aux doigts (AMA) ; un peu plus un
    // instant, quand la main s'ouvre autour d'une tour.
    const body = seated();
    const held = Object.values(HOLDS).flatMap(({ radius }) =>
      [0, 1].map((open) => handAt('right', new Vector3(0.05, 0.8, 0.05), EASY, radius, open)),
    );
    for (const right of held) {
      body.pose(posture({ right, left: CHIN_REST, lean: 18 }));
      for (const side of SIDES) {
        expect(foldsOf(body, 'thumb', side)[0]).toBeLessThan(70);
        expect(foldsOf(body, 'thumb', side)[1]).toBeLessThan(55);
        expect(foldsOf(body, 'thumb', side)[2]).toBeLessThan(80);
        for (const finger of ['f_index', 'f_middle', 'f_ring', 'f_pinky']) expect(foldsOf(body, finger, side)[1]).toBeLessThan(105);
      }
    }
  });

  it('respire : la tête et les épaules montent de quelques millimètres, les mains ne bougent pas', () => {
    const body = seated();
    const heights = (breath: number) => {
      body.pose(posture({ breath }));
      return ['head', 'upper_armR', 'upper_armL'].map((name) => boneAt(body, name).y * 1000);
    };
    const [empty, full] = [heights(0), heights(1)];
    full.forEach((height, index) => {
      expect(height - (empty[index] ?? NaN)).toBeGreaterThan(4);
      expect(height - (empty[index] ?? NaN)).toBeLessThan(20);
    });
    const hand = boneAt(body, 'handR');
    body.pose(posture());
    expect(boneAt(body, 'handR').distanceTo(hand)).toBeLessThan(1e-6);
  });

  it('pose le menton sur le dos de sa main, sans l’y enfoncer, où qu’il regarde', () => {
    const body = seated();
    for (const gaze of [new Vector3(0, 0.76, 0), new Vector3(0.16, 0.76, 0.16), new Vector3(-0.16, 0.76, -0.16), new Vector3(0, 1.06, -0.4)]) {
      body.pose(posture({ left: CHIN_REST, lean: 18, gaze }));
      const head = body.getObjectByName('DEF-head');
      if (!head) throw new Error('tête absente');
      let [deepest, closest] = [Infinity, Infinity];
      const chin: Vector3[] = [];
      const hand: Vector3[] = [];
      seeSkin(body, (at, bone) => {
        if (bone === 'head') chin.push(at.clone());
        if (/^(hand|f_|thumb).*L$/.test(bone)) hand.push(at.clone());
      });
      for (const at of hand) {
        // La tête est à peu près un œuf, vu de son os.
        const { x, y, z } = head.worldToLocal(at.clone());
        deepest = Math.min(deepest, Math.hypot(x / 0.078, (y - 0.12) / 0.122, z / 0.105));
        closest = Math.min(closest, ...chin.map((other) => other.distanceTo(at)));
      }
      expect(deepest).toBeGreaterThan(1);
      expect(closest).toBeLessThan(0.012);
      // Le coude s'appuie sur la table, ou juste au bord.
      expect(boneAt(body, 'forearmL').y).toBeLessThan(TABLE.height + 0.09);
    }
  });

  it('s’adosse si son siège le permet : le dos part en arrière, le bassin bascule, et les mains ne bougent pas', () => {
    const body = new Body(clone(model), COLORS, { lean: -22, tilt: 14, rise: 0.07 });
    const upright = seated();
    body.pose(easy());
    upright.pose(posture());
    expect(body.leanOf(easy())).toBeLessThan(-15);
    expect(boneAt(body, 'head').z).toBeGreaterThan(boneAt(upright, 'head').z + 0.1);
    const pelvis = (one: Body) => new Vector3(0, 0, 1).applyQuaternion(boneOf(one, 'hips').getWorldQuaternion(new Quaternion()));
    expect(MathUtils.radToDeg(pelvis(body).angleTo(pelvis(upright)))).toBeGreaterThan(10);
    for (const side of SIDES) {
      expect(boneAt(body, `hand${MARK[side]}`).distanceTo(boneAt(upright, `hand${MARK[side]}`)), side).toBeLessThan(0.001);
    }
  });

  it('se soulève autant que son siège le permet, et ne se penche pas moins qu’on le demande', () => {
    const far = posture({ right: onSquare('right', 7, 7) });
    const risen = (rise: number) => {
      const body = new Body(clone(model), COLORS, { lean: 10, tilt: 0, rise });
      body.pose(far);
      return boneAt(body, 'hips').y;
    };
    expect(risen(0.125) - risen(0.07)).toBeGreaterThan(0.01);
    const body = new Body(clone(model), COLORS, { lean: -22, tilt: 14, rise: 0.07 });
    const head = (least?: number) => {
      body.pose(easy(), least);
      return boneAt(body, 'head').z;
    };
    expect(head(0)).toBeLessThan(head() - 0.1);
    expect(head(-90)).toBe(head());
  });

  it('tourne la tête vers ce qu’il regarde', () => {
    const body = seated();
    const facing = (gaze: Vector3) => {
      body.pose(posture({ gaze }));
      return body.getObjectByName('DEF-head')?.getWorldDirection(new Vector3()) ?? new Vector3();
    };

    expect(facing(new Vector3(-0.3, 0.76, 0)).x).toBeLessThan(-0.2);
    expect(facing(new Vector3(0.3, 0.76, 0)).x).toBeGreaterThan(0.2);
    expect(facing(new Vector3(0, 0.76, 0.2)).y).toBeLessThan(facing(new Vector3(0, 0.76, -0.5)).y);
  });

  it('prend la même pose pour la même posture, d’où qu’il vienne', () => {
    const body = seated();
    const state = () => {
      const all: number[] = [];
      body.traverse(({ quaternion, position }) => all.push(...quaternion.toArray(), ...position.toArray()));
      return all;
    };
    body.pose(posture());
    const before = state();
    body.pose(posture({ right: onSquare('right', 0, 7) }));
    expect(state()).not.toEqual(before);
    body.attempt(posture({ left: onSquare('left', 5, 5) }));
    body.pose(posture());
    expect(state()).toEqual(before);
  });

  it('sent la peau de sa main là où three.js la dessine, posée ou essayée', () => {
    const body = seated();
    const hand = onSquare('right', 5, 3);
    body.pose(posture({ right: hand }));
    const drawn: Vector3[] = [];
    seeSkin(body, (at, bone) => {
      if (/^(hand|f_|thumb).*R$/.test(bone)) drawn.push(at.clone());
    });
    const check = () => {
      let felt = 0;
      let away = 0;
      body.feel('right', (at) => {
        if (at.distanceTo(hand.grip) > 0.08) return;
        felt += 1;
        away = Math.max(away, Math.min(...drawn.map((other) => other.distanceTo(at))));
      });
      expect(felt).toBeGreaterThan(120);
      expect(away).toBeLessThan(0.006);
    };
    check();
    body.pose(posture());
    body.attempt(posture({ right: hand }));
    check();
    // Un os que sa boule dit loin de tout ne se regarde pas ; les autres tiennent dans la leur.
    let low = 0;
    body.feel('right', ({ y }) => { low = Math.max(low, y); }, () => false);
    expect(low).toBe(0);
    let [felt, outside] = [0, 0];
    let ball = { center: new Vector3(), radius: 0 };
    body.feel(
      'right',
      (at) => {
        felt += 1;
        outside = Math.max(outside, at.distanceTo(ball.center) - ball.radius);
      },
      (center, radius) => {
        ball = { center: center.clone(), radius };
        return radius > 0.03;
      },
    );
    expect(felt).toBeGreaterThan(100);
    expect(felt).toBeLessThan(400);
    expect(outside).toBeLessThan(1e-9);
  });

  it('dit de combien un point entre dans son avant-bras ou dans sa main', () => {
    const body = seated();
    body.pose(posture());
    const [elbow, wrist] = [boneAt(body, 'forearmL'), boneAt(body, 'handL')];

    expect(body.depthAt('left', elbow.clone().lerp(wrist, 0.5))).toBeCloseTo(0.055, 3);
    expect(body.depthAt('left', wrist.clone().add(new Vector3(0, 0.2, 0)))).toBe(0);
    expect(body.depthAt('right', wrist)).toBe(0);
  });

  it('dit de combien se casse chaque poignet, comme on le voit sur ses os', () => {
    const body = seated();
    for (const side of SIDES) {
      for (const [file, rank] of [[1, 0], [6, 1], [3, 4], [7, 7]] as const) {
        const at = side === 'right' ? file : 7 - file;
        body.pose(posture({ [side]: onSquare(side, at, rank) }));
        expect(MathUtils.radToDeg(body.strainOf(side))).toBeCloseTo(wristAt(body, side), 3);
        expect(wristAt(body, side)).toBeGreaterThan(20);
      }
    }
  });

  it('dit le même angle pour plusieurs hauteurs du coude d’un coup', () => {
    const body = seated();
    const elbows = [-1.05, -0.35, 0.35];
    for (const side of SIDES) {
      const hand = onSquare(side, 4, 2);
      const asked = posture({ [side]: hand });
      const strains = body.strainsFor(asked, side, elbows);
      elbows.forEach((elbow, index) => {
        body.attempt({ ...asked, [side]: { ...hand, elbow } });
        expect(strains[index]).toBeCloseTo(body.strainOf(side), 9);
      });
      expect(new Set(strains.map((strain) => strain.toFixed(3))).size).toBe(3);
    }
  });

  it('porte ses couleurs, sans changer celles du modèle, et fait de l’ombre', () => {
    const body = seated();
    const colors = new Set<number>();
    body.traverse((part) => {
      if (!('material' in part)) return;
      const { material } = part as unknown as { material: { color: { getHex(): number } } };
      colors.add(material.color.getHex());
      expect(part.castShadow).toBe(true);
      expect(part.receiveShadow).toBe(true);
      expect(part.frustumCulled).toBe(false);
    });

    expect(colors).toEqual(new Set(Object.values(COLORS)));
    model.traverse((part) => {
      if (!('material' in part)) return;
      const { material } = part as unknown as { material: { color: { getHex(): number } } };
      expect(colors.has(material.color.getHex())).toBe(false);
    });
  });

  it('porte la licence de la main d’où vient le volume de ses paumes', () => {
    // La licence MIT demande que son texte suive toute copie : il est dans le fichier que la page télécharge.
    const license = readFileSync('src/scene/assets/player-license.txt', 'utf8');
    expect(license).toContain('Copyright (c) 2019 Amazon');
    expect(license).toContain('The above copyright notice and this permission notice');
    expect(readGlb(readFileSync('src/scene/assets/player.glb')).model.asset.copyright).toBe(license);
  });

  it('refuse un modèle auquel il manque un os', () => {
    const broken = clone(model);
    broken.getObjectByName('DEF-neck')?.removeFromParent();
    expect(() => new Body(broken, COLORS)).toThrow('os absent du modèle : neck');
  });
});
