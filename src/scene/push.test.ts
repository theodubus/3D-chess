import { MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Carry, EVERY, carryPose, carrySteps, planCarry } from './carry';
import { SUDDEN, type Sidestep, looksPushed, seekPush, waysFrom } from './push';
import { finish } from './search';

const HOME = new Vector3(0, 0.02, 0);
const PAWN = { radius: 0.015, height: 0.045 };
const AHEAD = new Vector3(0, 0, -1);
const anywhere = () => true;

/** Une pièce qui vient de là prendre la case, au ras de l'échiquier, ou par-dessus un voisin de cette hauteur. */
function coming(from: Vector3, over = 0) {
  const near = (at: Vector3) => at.distanceTo(HOME.clone().lerp(from, 0.45).setY(at.y)) < 0.03;
  const carry: Carry = planCarry(from, HOME.clone(), (at) => (over > 0 && near(at) ? 0.02 + over : 0.02));
  return { ...PAWN, carry, steps: carrySteps(carry) };
}

function pushed(from: Vector3, touched: (step: number, at: Vector3) => number = () => 0, free: (at: Vector3) => boolean = anywhere) {
  const taker = coming(from);
  const push = HOME.clone().sub(from).normalize();
  const plan = finish(seekPush(HOME, PAWN, taker, waysFrom(HOME, push, AHEAD, free), touched));
  return { taker, push, plan };
}

/** Où sont les deux pièces à ce pas. */
function both(taker: ReturnType<typeof coming>, { carry, delay }: Sidestep, step: number) {
  const progress = MathUtils.clamp((step - delay) / carrySteps(carry), 0, 1);
  return { taker: carryPose(taker.carry, step / taker.steps).position, taken: carryPose(carry, progress).position };
}

const DIAGONAL = new Vector3(-0.055, 0.02, 0.055);

describe('looksPushed', () => {
  it('veut que plus rien ne touche la pièce, et qu’elle ne bondisse pas', () => {
    expect(looksPushed({ left: 0, leap: 0.99 * SUDDEN })).toBe(true);
    expect(looksPushed({ left: 0, leap: SUDDEN })).toBe(false);
    expect(looksPushed({ left: 1e-4, leap: 0 })).toBe(false);
    // À peine un centimètre d'une image à la suivante : au-delà, on la voit sauter.
    expect(SUDDEN).toBeCloseTo(0.01, 2);
  });
});

describe('waysFrom', () => {
  const degrees = (side: Vector3, push: Vector3) => Math.round(MathUtils.radToDeg(side.angleTo(push)));

  it('préfère le sens du coup, et ne s’en écarte jamais de soixante degrés', () => {
    const push = new Vector3(1, 0, 0);
    const ways = waysFrom(HOME, push, AHEAD, anywhere);
    expect(degrees(ways[0]?.side ?? AHEAD, push)).toBe(0);
    expect(ways.map(({ cost }) => cost)).toEqual(ways.map(({ cost }) => cost).sort((a, b) => a - b));
    for (const { side } of ways) expect(side.angleTo(push)).toBeLessThan(MathUtils.degToRad(60));
  });

  it('écarte vers les derniers doigts une pièce qu’on pousserait droit devant soi, où elle se cacherait', () => {
    for (const ahead of [AHEAD, AHEAD.clone().negate()]) {
      const [best] = waysFrom(HOME, ahead, ahead, anywhere);
      const right = ahead.clone().cross(new Vector3(0, 1, 0));
      expect(degrees(best?.side ?? ahead, ahead)).toBe(55);
      expect(best?.side.dot(right)).toBeGreaterThan(0.7);
    }
  });

  it('dit jusqu’où l’échiquier est libre dans chaque direction', () => {
    const push = new Vector3(1, 0, 0);
    const [straight] = waysFrom(HOME, push, AHEAD, ({ x }) => x < 0.0305);
    expect(straight?.room).toBeCloseTo(0.03, 9);
    expect(waysFrom(HOME, push, AHEAD, () => false).every(({ room }) => room === 0)).toBe(true);
    expect(Math.max(...waysFrom(HOME, push, AHEAD, anywhere).map(({ room }) => room))).toBeLessThan(0.0811);
  });
});

describe('seekPush', () => {
  it('fait glisser la pièce prise devant l’autre, sans la toucher ni quitter l’échiquier', () => {
    const { taker, push, plan } = pushed(new Vector3(-0.07, 0.02, 0.02));
    expect(plan.left).toBe(0);
    let before = 0;
    for (let step = 0; step <= taker.steps; step += 1) {
      const { taker: at, taken } = both(taker, plan, step);
      const gone = taken.clone().sub(HOME);
      expect(Math.hypot(at.x - taken.x, at.z - taken.z)).toBeGreaterThan(2 * PAWN.radius);
      expect(taken.y).toBeCloseTo(HOME.y, 12);
      // Jamais en arrière, et tout droit.
      expect(gone.length()).toBeGreaterThanOrEqual(before - 1e-12);
      before = gone.length();
    }
    expect(plan.carry.to.clone().sub(HOME).angleTo(push)).toBeLessThan(1e-6);
    // À la fin, quatre millimètres d'air : la place des doigts qui viendront la prendre.
    expect(before).toBeGreaterThan(2 * PAWN.radius + 0.0039);
    expect(before).toBeLessThan(2 * PAWN.radius + 0.005);
  });

  it('ne la fait partir que tout près du contact, et la mène au bout avec l’autre', () => {
    const { taker, plan } = pushed(DIAGONAL);
    const still = both(taker, plan, plan.delay);
    expect(still.taken).toEqual(HOME);
    const { taker: at, taken } = both(taker, plan, plan.delay + EVERY);
    expect(taken.distanceTo(HOME)).toBeGreaterThan(0);
    expect(at.distanceTo(taken) - 2 * PAWN.radius).toBeLessThan(0.008);
    expect(plan.delay + carrySteps(plan.carry)).toBe(taker.steps);
  });

  it('s’écarte aussi de la main, et part plus tôt si elle devance la pièce qu’elle porte', () => {
    const alone = pushed(DIAGONAL).plan;
    const { taker, plan } = pushed(DIAGONAL, (step, at) =>
      Math.max(0, 0.05 - carryPose(coming(DIAGONAL).carry, step / coming(DIAGONAL).steps).position.distanceTo(at)));
    expect(plan.left).toBe(0);
    expect(plan.delay).toBeLessThan(alone.delay);
    for (let step = 0; step <= taker.steps; step += EVERY) {
      const { taker: at, taken } = both(taker, plan, step);
      expect(at.distanceTo(taken)).toBeGreaterThan(0.05 - 1e-4);
    }
  });

  it('change de direction si une voisine ou la main lui barre la route, et dit ce qui reste sinon', () => {
    const push = HOME.clone().sub(DIAGONAL).normalize();
    // La place est prise dans le sens du coup, et d'un côté.
    const free = (at: Vector3) => at.clone().sub(HOME).cross(push).y > -0.004 || at.distanceTo(HOME) < 0.02;
    const { plan } = pushed(DIAGONAL, undefined, free);
    expect(plan.left).toBe(0);
    expect(free(plan.carry.to)).toBe(true);
    expect(plan.carry.to.distanceTo(HOME)).toBeGreaterThan(0.03);

    expect(pushed(DIAGONAL, undefined, () => false).plan.left).toBeGreaterThan(0.01);
    expect(pushed(DIAGONAL, () => 0.001).plan.left).toBeGreaterThan(0);
  });

  it('dit le bond qu’elle devrait faire si l’autre lui tombait dessus', () => {
    const push = HOME.clone().sub(DIAGONAL).normalize();
    const leap = (over: number) => {
      const ways = waysFrom(HOME, push, AHEAD, anywhere);
      return finish(seekPush(HOME, PAWN, coming(DIAGONAL, over), ways, () => 0)).leap;
    };
    expect(leap(0)).toBeLessThan(0.006);
    expect(leap(0.09)).toBeGreaterThan(0.012);
  });
});
