/**
 * La durée d'un pas de l'animation, en secondes. Un quart d'image à 60 Hz : le
 * reste qui attend l'image suivante ne se voit pas comme une saccade.
 */
export const STEP_SECONDS = 1 / 240;

/** Change le temps qui passe en pas entiers : l'animation ne connaît que des pas. */
export class StepClock {
  private rest = 0;

  /** Les pas que ce temps écoulé permet ; ce qui n'en fait pas un entier attend l'appel suivant. */
  take(seconds: number): number {
    this.rest += seconds;
    const steps = Math.floor(this.rest / STEP_SECONDS);
    this.rest -= steps * STEP_SECONDS;
    return steps;
  }

  /**
   * Fait passer ce temps pas à pas. Ce qui avance ensemble s'y suit toujours dans le même ordre, que les
   * images se suivent vite ou lentement : le même instant est alors le même partout.
   */
  each(seconds: number, pass: (seconds: number) => void): void {
    for (let steps = this.take(seconds); steps > 0; steps -= 1) pass(STEP_SECONDS);
  }
}
