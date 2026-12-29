// Construit ShallowRed pour la page, depuis son dépôt au commit épinglé et avec ses propres
// commandes, puis le compare à son binaire natif : `npm run engine`.
//
// Rien n'est modifié du moteur, et aucune option de compilation ne s'ajoute : ce serait un autre
// moteur sous le même nom. Du même commit viennent les copies de `vendor/shallowred/`, qui parlent
// à ces modules. Demande git, rustup et Node 22.18 ou plus récent.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_FILES, engineProblems, readPin, writeManifest } from './files.ts';
import { licencesText, type Embedded } from './licences.ts';
import { copyTransport } from './transport.ts';

const destination = fileURLToPath(new URL('../../public/engine/', import.meta.url));
const vendor = fileURLToPath(new URL('../../vendor/shallowred/', import.meta.url));
const pin = readPin();

if (!engineProblems(destination, pin).length) {
  console.log(`Moteur déjà construit et comparé, au commit ${pin.commit}.`);
  process.exit();
}

const source = mkdtempSync(join(tmpdir(), 'shallowred-'));
const ui = join(source, 'ui');

function run(cwd: string, command: string, ...args: string[]) {
  console.log(`> ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

function read(cwd: string, command: string, ...args: string[]) {
  return execFileSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

interface Crate {
  name: string;
  version: string;
  license: string | null;
  authors: string[];
  repository: string | null;
  manifest_path: string;
  source: string | null;
}

/** Les textes de licence d'un dossier : `LICENSE-MIT`, `COPYING`, `UNLICENSE`… */
function licenceTexts(directory: string) {
  return readdirSync(directory)
    .filter((name) => /licen[cs]e|copying|notice/i.test(name))
    .map((name) => readFileSync(join(directory, name), 'utf8'));
}

/** Le code tiers compilé dans un module, sans ce qui ne sert qu'à le construire. */
function embeddedCrates(workspace: string, engine: string, target: string): Embedded[] {
  const tree = ['--package', engine, '--target', target, '--edges', 'normal,no-proc-macro'];
  const linked = new Set(
    read(workspace, 'cargo', 'tree', '--locked', ...tree, '--prefix', 'none', '--format', '{p}')
      .split('\n')
      .map((line) => line.split(' ').slice(0, 2).join(' ')),
  );
  const { packages } = JSON.parse(
    read(workspace, 'cargo', 'metadata', '--locked', '--format-version', '1'),
  ) as { packages: Crate[] };
  return packages
    // Sans origine, c'est le moteur lui-même.
    .filter(({ name, version, source: origin }) => origin !== null && linked.has(`${name} v${version}`))
    .map(({ name, version, license, authors, repository, manifest_path }) => {
      if (!license) throw new Error(`${name} ${version} ne déclare aucune licence.`);
      return {
        name,
        version,
        license,
        authors,
        repository: repository ?? `https://crates.io/crates/${name}`,
        texts: licenceTexts(dirname(manifest_path)),
      };
    });
}

/** La bibliothèque standard de Rust, que chaque module embarque aussi. */
function rustLibrary(): Embedded {
  const documents = join(read(source, 'rustc', '--print', 'sysroot').trim(), 'share/doc/rust/licenses');
  return {
    name: 'Bibliothèque standard de Rust',
    version: read(source, 'rustc', '--version').split(' ')[1] ?? '',
    license: 'MIT OR Apache-2.0',
    authors: ['The Rust Project Developers'],
    repository: 'https://github.com/rust-lang/rust',
    texts: ['MIT.txt', 'Apache-2.0.txt'].map((name) => readFileSync(join(documents, name), 'utf8')),
  };
}

try {
  // Rien de l'ancien moteur ne survit à une construction qui échoue.
  rmSync(destination, { recursive: true, force: true });

  run(source, 'git', 'init', '--quiet');
  run(source, 'git', 'fetch', '--quiet', '--depth', '1', pin.repository, pin.commit);
  run(source, 'git', '-c', 'advice.detachedHead=false', 'checkout', '--quiet', '--detach', pin.commit);
  copyTransport(ui, vendor, pin);

  run(source, 'rustup', 'target', 'add', 'wasm32-wasip1', 'wasm32-wasip1-threads');
  run(source, 'cargo', 'build', '--locked', '--release', '--bin', 'shallowred');
  run(ui, 'npm', 'ci', '--no-audit', '--no-fund');
  run(ui, 'node', 'dev/build-wasm.mjs');
  // La garde : mêmes nœuds, scores, variantes et coups que le binaire, sinon tout s'arrête ici.
  run(ui, 'node', 'dev/wasm-check.mjs');

  mkdirSync(destination, { recursive: true });
  for (const name of ENGINE_FILES.filter((file) => file.endsWith('.wasm')))
    copyFileSync(join(ui, 'src/engine/web', name), join(destination, name));
  const crates = [
    ...embeddedCrates(source, 'shallowred', 'wasm32-wasip1-threads'),
    ...embeddedCrates(join(ui, 'wasm'), 'shallowred-web', 'wasm32-wasip1'),
  ];
  const embedded = new Map(crates.map((crate) => [`${crate.name} ${crate.version}`, crate]));
  writeFileSync(
    join(destination, 'licences.txt'),
    licencesText(pin, [rustLibrary(), ...embedded.values()]),
  );
  writeManifest(destination, pin);
  console.log(`Moteur construit et comparé au binaire, au commit ${pin.commit}.`);
} finally {
  rmSync(source, { recursive: true, force: true });
}
