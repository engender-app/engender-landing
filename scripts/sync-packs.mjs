/* Copies what the packs page needs from the Journal repository: its pack
   schema (src/lib/data/packSchema.ts, a module with no imports, so the page
   checks a pack with exactly the rules the issue Action and pack:import run),
   every pack folder under src/lib/data/packs/, and the roadmap-pack issue
   form, whose field ids the GitHub link fills in. Nothing here imports the
   Journal at run time; the copies are committed, so the deploy needs no
   second checkout.

   It reads a git ref rather than a working tree, so it does not matter which
   branch the Journal's checkout is on. src/lib/packs/synced.json records the
   ref, its commit and a hash of every copied file, and tests/packs-sync.test.mjs
   fails on a copy edited by hand or one behind the ref.

   Run from anywhere: `npm run sync:packs`, or `node scripts/sync-packs.mjs
   <path to the Journal repository>`. Without a path it looks beside this
   repository's main checkout. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The Journal ref the packs come from. The issue form and the packs exist on
    v150 only until the 1.5.0 release; after it, this is `main`. */
export const APP_REF = 'v150';

const SCHEMA = 'src/lib/data/packSchema.ts';
const ISSUE_FORM = '.github/ISSUE_TEMPLATE/roadmap-pack.yml';
const PACKS = 'src/lib/data/packs';
const root = fileURLToPath(new URL('..', import.meta.url));
const target = join(root, 'src/lib/packs');
const recordPath = join(target, 'synced.json');

/** Where the Journal repository is: the given path, or `gender-diary` beside
    this repository's main checkout (a worktree's own parent is not that). */
function journalPath(given) {
  if (given) return resolve(given);
  const common = execFileSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  return resolve(dirname(common), '../gender-diary');
}

/** Each file to copy, as its path in the Journal and its path under src/lib/packs/. */
function sourceFiles(git) {
  const packs = git('ls-tree', '-r', '--name-only', APP_REF, '--', PACKS)
    .split('\n')
    .filter((file) => /\/[a-z]{2}\/[^/]+\.json$/.test(file));
  return [
    { from: SCHEMA, to: 'packSchema.ts' },
    { from: ISSUE_FORM, to: 'roadmap-pack.yml' },
    ...packs.map((file) => ({ from: file, to: `data/${file.slice(PACKS.length + 1)}` })),
  ];
}

const gitIn = (dir) => (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/** @param {string} file a path under src/lib/packs/ */
export const hashOf = (file) => createHash('sha256').update(readFileSync(join(target, file))).digest('hex');

/** Every file under src/lib/packs/ the sync owns, sorted. */
export function copiedFiles() {
  const data = existsSync(join(target, 'data')) ? readdirSync(join(target, 'data'), { recursive: true, encoding: 'utf8' }) : [];
  const files = data.filter((entry) => entry.endsWith('.json')).map((entry) => `data/${entry}`);
  for (const file of ['packSchema.ts', 'roadmap-pack.yml']) if (existsSync(join(target, file))) files.push(file);
  return files.sort();
}

/** @returns {{ ref: string, commit: string, files: Record<string, string> }} */
export const readRecord = () => JSON.parse(readFileSync(recordPath, 'utf8'));

/** What differs between the copy and the Journal ref, one line each, or null
    when the Journal repository or the ref is not here to compare with. */
export function driftFromSource(given) {
  const journal = journalPath(given);
  if (!existsSync(journal)) return null;
  const git = gitIn(journal);
  try {
    git('rev-parse', '--verify', APP_REF);
  } catch {
    return null;
  }
  const record = readRecord();
  const drift = [];
  if (record.ref !== APP_REF) drift.push(`synced from ${record.ref}, but APP_REF is ${APP_REF}`);
  const wanted = sourceFiles(git);
  const copied = copiedFiles();
  for (const { from, to } of wanted) {
    if (!copied.includes(to)) drift.push(`${to}: missing`);
    else if (git('show', `${APP_REF}:${from}`) !== readFileSync(join(target, to), 'utf8')) drift.push(`${to}: differs from ${APP_REF}:${from}`);
  }
  for (const file of copied) if (!wanted.some(({ to }) => to === file)) drift.push(`${file}: not in ${APP_REF}`);
  return drift;
}

function sync(given) {
  const journal = journalPath(given);
  const git = gitIn(journal);
  const commit = git('rev-parse', APP_REF).trim();
  rmSync(join(target, 'data'), { recursive: true, force: true });
  /** @type {Record<string, string>} */
  const files = {};
  for (const { from, to } of sourceFiles(git)) {
    mkdirSync(dirname(join(target, to)), { recursive: true });
    writeFileSync(join(target, to), git('show', `${APP_REF}:${from}`));
    files[to] = hashOf(to);
  }
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(recordPath, `${JSON.stringify({ ref: APP_REF, commit, files: sorted }, null, 2)}\n`);
  console.log(`packs and schema from ${journal} ${APP_REF} (${commit.slice(0, 9)}): ${Object.keys(files).length} files`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) sync(process.argv[2]);
