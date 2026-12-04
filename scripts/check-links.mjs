/* Follows every link the built site offers and reports the ones that go
   nowhere. Runs in CI on its own (ticket 11), not as part of `npm test`: the
   browser tests are hermetic and stay that way, and this one is not, because
   half its job is to ask other people's servers whether a link still works.

   The link that matters most is Start journal. It leaves this origin for the
   Journal's, and it is the site's only primary action, so a page that looks
   perfect and sends everyone to a host that is not answering is the failure
   worth catching. Channel links are the same shape of problem and are checked
   the same way: nothing here has a list of channels in it, because a channel
   goes live by becoming an ordinary link on the page, and this reads the page.

   Everything internal is resolved against the built directory rather than
   requested, so the internal half of the check needs no server and no network
   and says the same thing on a laptop as in CI. */
import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DEMO_URL, SITE_ORIGIN } from '../src/lib/site.ts';

const buildDirectory = fileURLToPath(new URL('../build', import.meta.url));

/* A browser's, because a store or a code host is entitled to refuse an
   anonymous script and that refusal is not a broken link. */
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

const files = (await readdir(buildDirectory, { recursive: true })).filter((entry) =>
  entry.endsWith('.html'),
);

/** Every href and src the built pages carry, with the page each one is on.
    Attribute values as written, so a report names what a reader would find in
    the source rather than something normalised past recognition. */
const links = new Map();
for (const file of files) {
  const html = await readFile(`${buildDirectory}/${file}`, 'utf8');
  const from = '/' + file.replace(/index\.html$/, '');
  for (const [, value] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (value.startsWith('#') || value.startsWith('data:') || value.startsWith('mailto:')) continue;
    if (!links.has(value)) links.set(value, new Set());
    links.get(value).add(from);
  }
}

/** Links that are meant to fail for now, each with the one status it is
    expected to answer and the reason. A pending link is still requested and
    its answer is printed, so nothing is hidden; only that exact status is
    tolerated. Any other answer (a DNS or TLS failure, a 404, another status)
    fails the run like any broken link, and a 2xx prints a note to remove the
    entry. The demo's host is set up but serves its first build at the v1.3.0
    release, and answers 500 until then. Delete the entry when the release is
    out. */
const pending = new Map([
  [DEMO_URL, { status: 500, reason: 'the demo serves its first build at the v1.3.0 release' }],
]);
const stillPending = [];

const problems = [];
const report = (target, detail) =>
  problems.push(`${target}\n    ${detail}\n    on ${[...links.get(target)].sort().join(', ')}`);

/** Whether the built directory answers this path, the way the host will: a
    path ending in a slash is served its index.html, anything else is a file. */
async function servedByTheBuild(pathname) {
  const decoded = decodeURIComponent(pathname);
  const file = decoded.endsWith('/') ? `${decoded}index.html` : decoded;
  return stat(`${buildDirectory}${file}`).then(
    (entry) => entry.isFile(),
    () => false,
  );
}

/** Why a link failed, or null if it did not. One request and one retry,
    because a single timeout is a slow network far more often than it is a dead
    link, and a check nobody trusts gets muted. */
async function failureFetching(url) {
  for (const attempt of [1, 2]) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: { 'user-agent': USER_AGENT },
        signal: AbortSignal.timeout(20_000),
      });
      await response.body?.cancel();
      return response.ok ? null : `answered ${response.status}`;
    } catch (error) {
      /* Node wraps a DNS, TLS or connection failure in a fetch error whose own
         message says only that it failed, and the cause is the part that names
         what went wrong. */
      const cause = error.cause?.message ? ` (${error.cause.message})` : '';
      if (attempt === 2) return `did not answer: ${error.message}${cause}`;
    }
  }
}

let external = 0;
for (const target of [...links.keys()].sort()) {
  const url = new URL(target, `${SITE_ORIGIN}/`);

  if (url.origin === SITE_ORIGIN) {
    if (!(await servedByTheBuild(url.pathname))) report(target, 'no such file in the build');
    continue;
  }

  external++;
  const failure = await failureFetching(url.href);
  const expected = pending.get(url.href);
  if (failure && expected && failure === `answered ${expected.status}`) {
    stillPending.push(`${target}\n    ${failure}, expected: ${expected.reason}`);
  } else if (failure) {
    report(target, failure);
  } else if (expected) {
    console.log(`${target} now answers: remove it from \`pending\` in scripts/check-links.mjs`);
  }
}

console.log(
  `links: ${links.size} across ${files.length} pages, ${external} of them off this origin`,
);
if (stillPending.length) {
  console.log(`\n${stillPending.length} pending, not failing:\n`);
  for (const line of stillPending) console.log(`  ${line}\n`);
}
if (problems.length) {
  console.log(`\n${problems.length} broken:\n`);
  for (const problem of problems) console.log(`  ${problem}\n`);
  process.exit(1);
}
console.log('every link resolves');
