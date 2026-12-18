/* The tester feedback page, driven in the built site: answers go into a mail
   to the support address in the page's order with unanswered questions left
   out, an empty form is refused under the buttons, the copy fallback carries
   the same text, and the page is Polish only and kept out of search. Run
   after a build (npm test does). */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createReporter, launchChromium, serveBuild } from './browser-harness.mjs';

const { server, base } = await serveBuild(fileURLToPath(new URL('../build', import.meta.url)));
const browser = await launchChromium();
const { ok, fail, finish } = createReporter();
const tests = [];
const test = (name, run) => tests.push({ name, run });

/** A visitor whose mail links are recorded instead of followed. */
async function visitor() {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => {
    window.clicked = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      window.clicked.push({ href: this.href, attached: this.isConnected });
      if (!this.href.startsWith('mailto:')) click.call(this);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(base + '/pl/feedback/');
  return { context, page, errors };
}

const EXPECTED_BODY = [
  'Jak długo korzystasz z aplikacji?',
  'Kilka dni',
  '',
  'Jak często zaglądasz do aplikacji?',
  'Codziennie',
  '',
  'Co najczęściej robisz w aplikacji?',
  'Dodaję wpisy, Statystyki',
  '',
  'Co nie działa, przeszkadza albo jest niejasne?',
  'Po odblokowaniu ekran był pusty.\nDruga linia.',
  '',
  'Jak oceniasz engender?',
  '4',
  '',
  'Telefon i wersja Androida',
  'Pixel 7, Android 15',
].join('\n');

async function fillSome(page) {
  await page.click('button.chip:has-text("Kilka dni")');
  // Pressed in the other order: the message keeps the page's order.
  await page.click('button.chip:has-text("Statystyki")');
  await page.click('button.chip:has-text("Dodaję wpisy")');
  await page.fill('#feedback-bad', 'Po odblokowaniu ekran był pusty.\nDruga linia.');
  await page.fill('#feedback-good', '   ');
  await page.click('button.chip:text-is("4")');
  await page.click('button.chip:text-is("Codziennie")');
  await page.fill('#feedback-phone', 'Pixel 7, Android 15');
}

test('Wyślij e-mailem opens a mail to the support address with the answers, empty ones left out', async () => {
  const { context, page, errors } = await visitor();
  try {
    await fillSome(page);
    await page.click('button:has-text("Wyślij e-mailem")');
    await page.waitForFunction(() => window.clicked.some(({ href }) => href.startsWith('mailto:')));
    const [click] = await page.evaluate(() => window.clicked);
    assert.equal(click.attached, true, 'the mail link was clicked detached, which Firefox ignores');
    const mail = new URL(click.href);
    assert.equal(mail.pathname, 'help@engender.app');
    assert.equal(mail.searchParams.get('subject'), 'Opinia z testów engender');
    assert.equal(mail.searchParams.get('body'), EXPECTED_BODY);
    assert.ok(!mail.searchParams.get('body').includes('\u00a0'), 'the mail carries no-break spaces');
    const result = page.locator('.result.sent');
    await result.getByText('Wiadomość powinna być już otwarta').waitFor();
    assert.equal(await result.getByRole('link', { name: 'Otwórz ją jeszcze raz' }).getAttribute('href'), click.href);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Skopiuj treść puts the same text on the clipboard', async () => {
  const { context, page } = await visitor();
  try {
    await fillSome(page);
    await page.click('button:has-text("Skopiuj treść")');
    await page.locator('.result.copied').getByText('Treść jest w schowku.').waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), EXPECTED_BODY);
  } finally {
    await context.close();
  }
});

test('An empty form is refused with a line under the buttons, which goes with the first answer', async () => {
  const { context, page } = await visitor();
  try {
    await page.click('button:has-text("Wyślij e-mailem")');
    const problem = page.locator('.problem');
    await problem.getByText('Formularz jest pusty. Odpowiedz choć na jedno pytanie.').waitFor();
    assert.deepEqual(await page.evaluate(() => window.clicked), []);
    await page.fill('#feedback-missing', 'Eksportu do PDF.');
    await problem.waitFor({ state: 'detached' });
  } finally {
    await context.close();
  }
});

test('The page is Polish only: no English alternate, no language switch, noindex, not in llms.txt', async () => {
  const { context, page } = await visitor();
  try {
    assert.equal(await page.locator('html').getAttribute('lang'), 'pl');
    // Production keeps it too; tests/site.test.mjs checks that flavour.
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
    assert.equal(await page.locator('link[hreflang]').count(), 0);
    assert.equal(await page.locator('meta[property="og:locale:alternate"]').count(), 0);
    assert.equal(await page.locator('.language-control').count(), 0);
    assert.equal(await page.locator('a[href*="/en/"]').count(), 0, 'a link leads to the English site');
    const english = await fetch(`${base}/en/feedback/`);
    assert.equal(english.status, 404);
    const llms = await (await fetch(`${base}/llms.txt`)).text();
    assert.ok(!llms.includes('/feedback/'), 'llms.txt lists the feedback page');
    assert.equal((await fetch(`${base}/pl/feedback/index.md`)).status, 404);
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
process.exit(finish('All feedback page browser tests passed'));
