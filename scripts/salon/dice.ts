/** Des nombres qui ont l'air tirés au sort entre deux bornes, toujours les mêmes pour un même départ. */
export function dice(seed: number): (from: number, to: number) => number {
  let state = seed;
  return (from, to) => {
    state = (state * 16807) % 2147483647;
    return from + ((to - from) * state) / 2147483647;
  };
}
