// Refuse une page construite sans le moteur épinglé, ou avec un module qui n'est pas celui
// qu'on a comparé au binaire : `npm run check:engine`, avant toute publication.
import { fileURLToPath } from 'node:url';
import { engineProblems, readPin } from './files.ts';

const problems = engineProblems(
  fileURLToPath(new URL('../../dist/engine/', import.meta.url)),
  readPin(),
);
for (const problem of problems) console.error(`dist/engine : ${problem}`);
if (problems.length) process.exit(1);
console.log('Le moteur de la page construite est celui qui a été comparé au binaire.');
