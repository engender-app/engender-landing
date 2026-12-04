/* Copies the Journal's screenshots for this site into static/ and
   src/lib/cellShots.json, from site-screens/ at the Journal's latest stable
   release, or at APP_REF when set. The Journal's pull requests shoot them;
   this repository keeps no copy. Set GH_TOKEN to raise GitHub's rate limit.
   See docs/landing-screenshots.md. */
import { execFile } from 'node:child_process';
import { cp, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const repository = 'engender-app/engender';
const root = fileURLToPath(new URL('..', import.meta.url));

async function latestRelease() {
  /** @type {Record<string, string>} */
  const headers = { accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.authorization = `Bearer ${process.env.GH_TOKEN}`;
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, { headers });
  if (!response.ok) throw new Error(`latest release of ${repository}: HTTP ${response.status}`);
  return (await response.json()).tag_name;
}

const ref = process.env.APP_REF || await latestRelease();
const clone = await mkdtemp(join(tmpdir(), 'app-screens-'));
try {
  await run('git', ['clone', '--quiet', '--depth', '1', '--branch', ref, '--filter=blob:none', '--sparse', `https://github.com/${repository}.git`, clone]);
  await run('git', ['-C', clone, 'sparse-checkout', 'set', 'site-screens']);
  const source = join(clone, 'site-screens');
  await stat(source).catch(() => { throw new Error(`${repository} ${ref} has no site-screens/`); });
  for (const dir of ['screens', 'guide', 'splash']) {
    await rm(join(root, 'static', dir), { recursive: true, force: true });
    await cp(join(source, 'static', dir), join(root, 'static', dir), { recursive: true });
  }
  await cp(join(source, 'src/lib/cellShots.json'), join(root, 'src/lib/cellShots.json'));
  console.log(`screenshots from ${repository} ${ref}`);
} finally {
  await rm(clone, { recursive: true, force: true });
}
