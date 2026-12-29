// Fait de la page construite un seul fichier HTML, à montrer hors de GitHub Pages :
// `npx vite build && node inline.mjs dist sortie.html`.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';

const [, , dist, out] = argv;
const asset = (ending) => {
  const name = readdirSync(`${dist}/assets`).find((file) => file.endsWith(ending));
  return readFileSync(`${dist}/assets/${name}`, 'utf8');
};
const search =
  'Un prototype de partie d’échecs en 3D : un mannequin assis à une table joue les blancs et ' +
  'déplace les pièces à la main. On lance la lecture, on avance coup par coup, on tourne la ' +
  'caméra au doigt, et on choisit une autre partie en PGN.';
// Une fonction en remplacement : le code contient des `$&`, que `replace` lirait.
const page = readFileSync(`${dist}/index.html`, 'utf8')
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${asset('.css')}</style>`)
  .replace(
    '<title>3D-chess</title>',
    () => `<title>Prototype du joueur assis</title>\n    <meta name="claude:search" content="${search}" />`,
  )
  .replace(/\s*<a href="licences.txt"[^>]*>.*?<\/a>/, '')
  .replace(
    '</body>',
    () =>
      `<script type="module">${asset('.js').replaceAll('</script', '<\\/script')}</script>\n  </body>`,
  );
// La licence des bibliothèques suit toute copie de leur code.
const licences = readFileSync(`${dist}/licences.txt`, 'utf8').replaceAll('--', '- -');
writeFileSync(out, page.replace('</html>', () => `<!--\n${licences}\n-->\n</html>`));
