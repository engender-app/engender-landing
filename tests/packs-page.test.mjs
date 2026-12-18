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
      window.clicked.push({ href: this.href, attached: this.isConnected, download: this.download });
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
    await page.waitForFunction(() => window.clicked.some(({ href }) => href.startsWith('mailto:')));
    const clicks = await page.evaluate(() => window.clicked);
    assert.deepEqual(clicks.map(({ download, attached }) => [download || 'mail', attached]), [['pack-de.json', true], ['mail', true]]);
    const mail = new URL(clicks[1].href);
    assert.equal(mail.pathname, 'help@engender.app');
    assert.match(mail.searchParams.get('body'), /pack-de\.json/);
    await page.locator('.result').getByText('pack-de.json is in your downloads').waitFor();
  } finally {
    await context.close();
  }
});

test('Submit on GitHub puts a short pack in the issue form field', async () => {
  const { context, page } = await visitor();
  try {
    await fillGermany(page);
    await page.click('button:has-text("Submit on GitHub")');
    await page.locator('.result').getByText('The issue form opened in a new tab.').waitFor();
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
    await page.locator('.result').getByText('so the page copied it.').waitFor();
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
    await page.locator('.summary').getByText('4 pola do poprawy, pierwsze: co może się zmienić.').waitFor();
    assert.deepEqual(
      await page.locator('[aria-invalid="true"]').evaluateAll((fields) => fields.map((field) => field.id.replace(/step-\d+/, 'step'))),
      ['pack-caveat', 'pack-markerNote', 'pack-sources', 'step-title'],
    );
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'pack-caveat');
    assert.equal(await page.evaluate(() => window.clicked.length), 0);
    assert.equal(await page.locator('#pack-caveat-problem').innerText(), 'Napisz, co może się zmienić. Jeśli nic, też to napisz.');
    await page.fill('#pack-caveat', 'Zastrzeżenie.');
    await page.locator('#pack-caveat-problem').waitFor({ state: 'detached' });
  } finally {
    await context.close();
  }
});

test('a pack with no steps puts focus on Add a step, which names the problem', async () => {
  const { context, page } = await visitor();
  try {
    await fillGermany(page);
    await page.click('[data-step] .icon[aria-label^="Remove"]');
    await page.click('button:has-text("Send by email")');
    await page.locator('.summary').getByText('1 field needs work: the steps.').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.className.includes('add')), true);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-describedby')), 'steps-problem');
    assert.equal(await page.locator('#steps-problem').innerText(), 'Add at least one step.');
  } finally {
    await context.close();
  }
});

test('two quick picks leave the second pack on screen, fully visible', async () => {
  for (const gap of [60, 200, 300]) {
    const { context, page } = await visitor();
    try {
      await page.selectOption('#pack-country', 'pl');
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        window.opacities = [];
        const sample = () => {
          window.opacities.push(Number(getComputedStyle(document.querySelector('.pack')).opacity));
          if (window.opacities.length < 120) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await page.selectOption('#pack-country', 'de');
      await page.waitForTimeout(gap);
      await page.selectOption('#pack-country', 'ua');
      await page.waitForTimeout(1200);
      assert.equal(await page.inputValue('#pack-name'), 'Україна');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.pack')).opacity), '1', `gap ${gap}ms`);
      assert.equal(await page.evaluate(() => document.querySelector('.pack').getAnimations().length), 0);
      const jump = await page.evaluate(() => Math.max(...window.opacities.slice(1).map((o, i) => Math.abs(o - window.opacities[i]))));
      assert.ok(jump <= 0.5, `gap ${gap}ms: the pack's opacity jumped ${jump.toFixed(2)} in one frame`);
    } finally {
      await context.close();
    }
  }
});

test('moves and removals are read out from a region that was already there, and a removal can be undone', async () => {
  const { context, page } = await visitor();
  try {
    await page.selectOption('#pack-country', 'pl');
    const region = page.locator('.packs > [role="status"][aria-live="polite"]');
    assert.equal(await region.count(), 1);
    await page.locator('[data-step] .move').nth(1).click();
    await page.waitForFunction(() => document.querySelector('.packs > [role="status"]').textContent === 'Moved to step 2.');
    const second = await page.locator('[data-step] textarea.title').nth(1).inputValue();
    await page.locator('[data-step] .icon[aria-label^="Remove"]').nth(1).click();
    await page.waitForFunction(() => document.querySelector('.packs > [role="status"]').textContent === 'Step 2 removed.');
    await page.waitForFunction(() => document.querySelectorAll('[data-step]').length === 16);
    await page.click('.send-bar .undo');
    await page.waitForFunction(() => document.querySelectorAll('[data-step]').length === 17);
    assert.equal(await page.locator('[data-step] textarea.title').nth(1).inputValue(), second);
    assert.equal(await page.evaluate(() => document.activeElement?.value), second);
  } finally {
    await context.close();
  }
});

test('a changed step can be restored, and the bar counts the edits', async () => {
  const { context, page } = await visitor();
  try {
    await page.selectOption('#pack-country', 'pl');
    await page.locator('.send-bar').getByText('No edits yet').waitFor();
    const title = page.locator('[data-step] textarea.title').nth(2);
    const original = await title.inputValue();
    await title.fill('Opłata 200 zł na konto sądu');
    await page.locator('.send-bar').getByText('1 edit').waitFor();
    await page.click('[data-step] .restore');
    assert.equal(await title.inputValue(), original);
    await page.locator('.send-bar').getByText('No edits yet').waitFor();
  } finally {
    await context.close();
  }
});

test('leaving asks first while edits are unsent, including edits made after a send', async () => {
  const { context, page } = await visitor();
  const leaving = () => page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    dispatchEvent(event);
    return event.defaultPrevented;
  });
  try {
    await fillGermany(page);
    assert.equal(await leaving(), true);
    await page.click('button:has-text("Submit on GitHub")');
    await page.locator('.result').getByText('The issue form opened in a new tab.').waitFor();
    assert.equal(await leaving(), false);
    await page.locator('[data-step] textarea.title').first().fill('Anmeldung beim Standesamt, schriftlich');
    assert.equal(await leaving(), true);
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
