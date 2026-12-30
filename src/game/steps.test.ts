import { describe, expect, it } from 'vitest';
import { STEP_SECONDS, StepClock } from './steps';

describe('StepClock', () => {
  it('rend les pas entiers, et garde le reste pour l’appel suivant', () => {
    const clock = new StepClock();

    expect(clock.take(2.5 * STEP_SECONDS)).toBe(2);
    expect(clock.take(0.25 * STEP_SECONDS)).toBe(0);
    expect(clock.take(0.5 * STEP_SECONDS)).toBe(1);
  });

  it('ne perd pas de temps, quel que soit son découpage', () => {
    const seconds = 10;
    for (const slices of [7, 600, 1440, 100_000]) {
      const clock = new StepClock();
      let steps = 0;
      for (let slice = 0; slice < slices; slice += 1) steps += clock.take(seconds / slices);

      expect(Math.abs(steps - seconds / STEP_SECONDS), String(slices)).toBeLessThanOrEqual(1);
    }
  });

  it('fait passer le temps pas à pas, le même nombre de pas quelle que soit la cadence des images', () => {
    const passed = (images: number) => {
      const clock = new StepClock();
      const steps: number[] = [];
      for (let image = 0; image < images; image += 1) clock.each(1.0001 / images, (seconds) => steps.push(seconds));
      return steps;
    };

    expect(passed(30)).toEqual(Array.from({ length: 1 / STEP_SECONDS }, () => STEP_SECONDS));
    expect(passed(144)).toEqual(passed(30));
  });
});
