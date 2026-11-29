// Tumbleforge is a small physics playground built around creative construction.
// Players place parts, test their machines, and solve compact movement challenges.
// This handoff copies the playable build and records the submission dossier.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(source: string, destination: string): number {
  cpSync(source, destination, { recursive: true });
  let files = 0;
  for (const entry of readdirSync(source)) {
    const path = join(source, entry);
    files += statSync(path).isDirectory() ? copyTree(path, join(destination, entry)) : 1;
  }
  return files;
}

function ensureDirs(): void {
  mkdirSync(out, { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

function writeDossier(): number {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  return statSync(dossierPath).size;
}

function main(): void {
  ensureDirs();
  const copied = copyTree(join(root, 'game'), join(out, 'game'));
  const screenshots = join(root, 'screenshots');
  if (existsSync(screenshots)) copyTree(screenshots, join(out, 'screenshots'));

  try {
    const dossierBytes = writeDossier();
    console.log(`files copied: ${copied}`);
    console.log(`dossier written bytes: ${dossierBytes}`);
  } catch (error) {
    const value = error as { name?: string; constructor?: { name?: string }; path?: string; cap?: string };
    if (value.name === 'DossierError' || value.constructor?.name === DossierError.name) {
      console.error(`refused: ${value.path ?? '(unknown path)'} exceeds ${value.cap ?? '(unknown cap)'}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

main();
