/* The packs page, driven in the built site: both send routes produce the file
   the Journal's packFromSubmission accepts, the GitHub link carries it when it
   fits and the clipboard carries it word for word when it does not, and every
   problem shows under its own field. Run after a build (npm test does). */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createReporter, launchChromium, serveBuild } from './browser-harness.mjs';
import { packFromSubmission } from '../src/lib/packs/packSchema.ts';

const read = async (file) => JSON.parse(await readFile(new URL(`../src/lib/packs/data/pl/${file}`, import.meta.url), 'utf8'));
const pl = { pack: await read('pack.json'), texts: { pl: await read('pl.json'), en: await read('en.json') } };

const { server, base } = await serveBuild(fileURLToPath(new URL('../build', import.meta.url)));
const browser = await launchChromium();
const { ok, fail, finish } = createReporter();
const tests = [];
const test = (name, run) => tests.push({ name, run });

/** A visitor whose new tabs and mail links are recorded instead of followed. */
async function visitor(path = '/en/packs/') {
  const context = await browser.newContext({ acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => {
    Object.assign(window, { opened: [], clicked: [] });
    window.open = (url) => (window.opened.push(String(url)), null);
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      window.clicked.push(this.href);
      if (!this.href.startsWith('mailto:')) click.call(this);
    };
  });
  const page = await context.newPage();
  await page.goto(base + path);
  return { context, page };
}

async function fillGermany(page) {
  await page.selectOption('#pack-country', 'de');
  await page.fill('#pack-caveat', 'Das Selbstbestimmungsgesetz gilt seit dem 1. November 2024.');
  await page.fill('#pack-markerNote', 'Der Eintrag kann weiblich, männlich, divers oder leer sein.');
  await page.fill('#pack-sources', 'Gesetzestext, Stand 1. Dezember 2026.');
  await page.locator('[data-step] textarea.title').first().fill('Anmeldung beim Standesamt');
}

const accepts = (text, base) => {
  const result = packFromSubmission(JSON.parse(text), base, '2026-12-17');
  assert.ok('pack' in result, `the schema refused the file: ${JSON.stringify(result)}`);
  return result.pack;
};

test('Send by email downloads pack-<cc>.json the schema accepts, and opens a mail to the support address', async () => {
  const { context, page } = await visitor();
  try {
    await fillGermany(page);
    const pending = page.waitForEvent('download');
    await page.click('button:has-text("Send by email")');
    const download = await pending;
    assert.equal(download.suggestedFilename(), 'pack-de.json');
    const text = await readFile(await download.path(), 'utf8');
    assert.deepEqual(accepts(text).pack.steps, [{ key: 'de-legal-anmeldung-beim-standesamt' }]);
    const mail = new URL(await page.evaluate(() => window.clicked.find((href) => href.startsWith('mailto:'))));
    assert.equal(mail.pathname, 'help@engender.app');
    assert.match(mail.searchParams.get('body'), /pack-de\.json/);
    await page.getByText('pack-de.json is in your downloads').waitFor();
  } finally {
    await context.close();
  }
});

test('Submit on GitHub puts a short pack in the issue form field', async () => {
  const { context, page } = await visitor();
  try {
    await fillGermany(page);
    await page.click('button:has-text("Submit on GitHub")');
    await page.getByText('The issue form opened in a new tab.').waitFor();
    const url = new URL(await page.evaluate(() => window.opened[0]));
    assert.equal(url.origin + url.pathname, 'https://github.com/engender-app/engender/issues/new');
    assert.equal(url.searchParams.get('template'), 'roadmap-pack.yml');
    accepts(url.searchParams.get('pack'));
  } finally {
    await context.close();
  }
});

test('past the link limit, the clipboard holds the file word for word and the form opens empty', async () => {
  const { context, page } = await visitor();
  try {
    await page.selectOption('#pack-country', 'pl');
    await page.click('button:has-text("Submit on GitHub")');
    await page.getByText('so the page copied it instead').waitFor();
    const url = new URL(await page.evaluate(() => window.opened[0]));
    assert.equal(url.searchParams.has('pack'), false);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const pack = accepts(copied, pl);
    assert.deepEqual(pack.texts.pl, pl.texts.pl);
    assert.match(copied, /^\{\n {2}"pack": \{\n {4}"key": "pl"/);
  } finally {
    await context.close();
  }
});

test('an empty new pack shows each problem under its field and sends nothing', async () => {
  const { context, page } = await visitor('/pl/packs/');
  try {
    await page.selectOption('#pack-country', 'de');
    await page.click('button:has-text("Wyślij mailem")');
    await page.getByText('Najpierw popraw zaznaczone pola.').waitFor();
    assert.deepEqual(
      await page.locator('[aria-invalid="true"]').evaluateAll((fields) => fields.map((field) => field.id.replace(/step-\d+/, 'step'))),
      ['pack-caveat', 'pack-markerNote', 'pack-sources', 'step-title'],
    );
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'pack-caveat');
    assert.equal(await page.evaluate(() => window.clicked.length), 0);
    await page.fill('#pack-caveat', 'Zastrzeżenie.');
    await page.locator('#pack-caveat-problem').waitFor({ state: 'detached' });
  } finally {
    await context.close();
  }
});

for (const { name, run } of tests) {
  try {
    await run();
    ok(name);
  } catch (error) {
    fail(name, error);
    if (process.env.VERBOSE) console.error(error);
  }
}
await browser.close();
server.close();
process.exit(finish('All packs page browser tests passed'));
