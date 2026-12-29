// Ce que `browser.ts` ajoute à la page qu'il essaie, et qui n'est jamais publié : jouer un coup
// après 1. e4, par la connexion et la session dont la page se servira.
import { connectEngine } from '../../src/engine/connect';
import { UciSession } from '../../vendor/shallowred/src/engine/UciSession';

async function playMove() {
  const { engine, route } = await connectEngine((message) => {
    session.fail(message);
  });
  let changed = () => {};
  let state = 'connecting';
  const session = new UciSession(
    engine,
    (snapshot) => {
      state = snapshot.error || snapshot.state;
      changed();
    },
    20_000,
  );
  session.start();
  await new Promise<void>((resolve, reject) => {
    changed = () => {
      if (state === 'ready') resolve();
      else if (state !== 'connecting') reject(new Error(state));
    };
  });
  const move = await session.search('position startpos moves e2e4', 300, 'b');
  await session.dispose();
  return { route, move };
}

export type PlayMove = typeof playMove;
Object.assign(window, { playMove });
