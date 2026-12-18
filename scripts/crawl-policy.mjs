/* Writes the crawl policy beside the built pages, as the last step of
   `npm run build`: robots.txt always, sitemap.xml and the IndexNow key file
   when the build is production, and a robots noindex in every page when it
   is not.

   SITE_ENV decides which build this is, and unset means preview, so a build
   is excluded from indexing unless the deploy making it says
   SITE_ENV=production out loud. Forgetting the variable on a new deploy path
   therefore yields an unindexed preview, never an indexed one.

   The exclusion is a meta noindex per page rather than a robots.txt
   Disallow, because a disallowed page is never crawled, its noindex is never
   read, and the bare URL can still end up indexed. Crawling stays open in
   both flavours; the sitemap generated from the built pages, and the pages
   themselves, are what differ.

   An unlisted page (`UNLISTED_PAGES` in src/lib/site.ts) keeps its noindex
   in production as well and stays out of the sitemap: it is for the people
   given its link.

   Everything is derived from the build directory and SITE_ORIGIN, so running
   the script again in the other flavour rewrites cleanly. The tests flip a
   single build both ways and rely on that. */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { INDEXNOW_KEY, SITE_ORIGIN, unlistedPaths } from '../src/lib/site.ts';

const production = process.env.SITE_ENV === 'production';
const buildDirectory = fileURLToPath(new URL('../build', import.meta.url));

const NOINDEX = '<meta name="robots" content="noindex">';

/** Every page the built site actually has, as origin-relative paths: the
    directories adapter-static gave an index.html, which is every prerendered
    page and nothing else. `_app` holds assets, not pages. */
const pages = (await readdir(buildDirectory, { recursive: true }))
  .filter((entry) => entry.split('/').pop() === 'index.html')
  .filter((entry) => !entry.split('/').includes('_app'))
  .map((entry) => '/' + entry.slice(0, -'index.html'.length))
  .sort();
const unlisted = new Set(unlistedPaths());
const listed = pages.filter((path) => !unlisted.has(path));

for (const path of pages) {
  const file = `${buildDirectory}${path}index.html`;
  const html = await readFile(file, 'utf8');
  const flavoured = production && !unlisted.has(path)
    ? html.replace(`<head>${NOINDEX}`, '<head>')
    : html.includes(NOINDEX)
      ? html
      : html.replace('<head>', `<head>${NOINDEX}`);
  if (flavoured !== html) await writeFile(file, flavoured);
}

/* The crawlers behind AI search and AI assistants, named although `*`
   already lets them in. Naming them puts the choice on record (Alicja,
   2026-11-18: all of them, training included, because a model that has read
   this site can recommend the app), and it survives a later `*` rule that
   was meant for somebody else. Each vendor splits search, a user's own
   fetch and training into separate names, and all three are welcome. */
const AI_CRAWLERS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
];

const robots = production
  ? [
      'User-agent: *',
      'Disallow:',
      '',
      ...AI_CRAWLERS.map((agent) => `User-agent: ${agent}`),
      'Allow: /',
      '',
      `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
      '',
    ].join('\n')
  : [
      '# Preview build. Every page carries a robots noindex, and crawling stays',
      '# open so it can be read. Production builds set SITE_ENV=production.',
      'User-agent: *',
      'Disallow:',
      '',
    ].join('\n');
await writeFile(`${buildDirectory}/robots.txt`, robots);

if (production) {
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...listed.map((path) => `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
  await writeFile(`${buildDirectory}/sitemap.xml`, sitemap);
  await writeFile(`${buildDirectory}/${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
} else {
  await rm(`${buildDirectory}/sitemap.xml`, { force: true });
  await rm(`${buildDirectory}/${INDEXNOW_KEY}.txt`, { force: true });
}

console.log(
  production
    ? `crawl policy: production, ${listed.length} pages in the sitemap, noindex on ${unlisted.size} unlisted`
    : `crawl policy: preview, noindex on ${pages.length} pages, no sitemap`,
);
