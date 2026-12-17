/* Where the Journal repository is, for the scripts that copy from it: the
   path given on the command line, or `gender-diary` beside this repository's
   main checkout. A worktree's own parent is not that, so the main checkout is
   found through git rather than from the working directory. */
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** @param {string | undefined} given */
export function journalPath(given) {
  if (given) return resolve(given);
  const common = execFileSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  return resolve(dirname(common), '../gender-diary');
}
