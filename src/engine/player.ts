import { UciSession } from '../../vendor/shallowred/src/engine/UciSession';
import type { Thinker } from '../game/live';
import { type ModuleName, connectEngine } from './connect';

/** Un moteur prêt à jouer une partie, à arrêter quand elle est finie. */
export interface Player extends Thinker {
  dispose(): Promise<void>;
}

/**
 * Démarre un moteur, téléchargé la première fois : `onDownload` reçoit la part arrivée, de 0 à 1.
 * Échoue avec un message en français, qui se montre tel quel.
 */
export type StartPlayer = (onDownload: (share: number) => void) => Promise<Player>;

/** Ce que `npm run engine` laisse à côté des modules : leur taille, entre autres. */
interface Modules {
  files: Record<`${ModuleName}.wasm`, { bytes: number }>;
}

/** Le temps laissé au moteur pour répondre, en plus de celui de sa pendule, en millisecondes. */
const PATIENCE = 20_000;

/**
 * De quoi démarrer le moteur publié avec cette page ; rien si elle a été construite sans lui.
 * Ne télécharge que la liste de ses modules.
 */
export async function findPlayer(): Promise<StartPlayer | undefined> {
  let modules: Modules;
  try {
    const answer = await fetch('engine/modules.json', { cache: 'no-cache' });
    modules = (await answer.json()) as Modules;
  } catch {
    // Sans moteur, le serveur répond une page, et hors ligne, rien.
    return undefined;
  }

  return async (onDownload) => {
    let session: UciSession;
    const { engine } = await connectEngine(
      (message) => {
        session.fail(message);
      },
      (name, received) => {
        // La taille qu'annonce le serveur est celle du fichier compressé ; ces octets ne le sont plus.
        onDownload(received / modules.files[`${name}.wasm`].bytes);
      },
    );
    return new Promise((resolve, reject) => {
      session = new UciSession(
        engine,
        ({ state, error }) => {
          if (state === 'ready') resolve(session);
          if (state === 'error') reject(new Error(error));
        },
        PATIENCE,
      );
      session.start();
    });
  };
}
