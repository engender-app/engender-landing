/* The tester feedback page, driven in the built site: answers go into a mail
   to the support address in the page's order with unanswered questions left
   out, an empty form is refused under the buttons, the copy fallback carries
   the same text, and the page exists in both languages, linked to its twin and kept out of search. Run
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
async function visitor(path = '/pl/feedback/') {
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
  await page.goto(base + path);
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

const EXPECTED_BODY_EN = [
  "How long have you been using the app?",
  'A few days',
  '',
  'How often do you open the app?',
  'Every day',
  '',
  'What do you do most in the app?',
  'Add entries, Look back',
  '',
  "What doesn't work, gets in the way or is unclear?",
  'The screen was blank after unlocking.\nSecond line.',
  '',
  'How would you rate engender?',
  '4',
  '',
  'Phone and Android version',
  'Pixel 7, Android 15',
].join('\n');

test('English: the mail carries the English subject and questions in page order', async () => {
  const { context, page, errors } = await visitor('/en/feedback/');
  try {
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.click('button.chip:has-text("A few days")');
    await page.click('button.chip:text-is("Look back")');
    await page.click('button.chip:has-text("Add entries")');
    await page.fill('#feedback-bad', 'The screen was blank after unlocking.\nSecond line.');
    await page.fill('#feedback-good', '   ');
    await page.click('button.chip:text-is("4")');
    await page.click('button.chip:text-is("Every day")');
    await page.fill('#feedback-phone', 'Pixel 7, Android 15');
    await page.click('button:has-text("Send by email")');
    await page.waitForFunction(() => window.clicked.some(({ href }) => href.startsWith('mailto:')));
    const [click] = await page.evaluate(() => window.clicked);
    const mail = new URL(click.href);
    assert.equal(mail.pathname, 'help@engender.app');
    assert.equal(mail.searchParams.get('subject'), 'engender test feedback');
    assert.equal(mail.searchParams.get('body'), EXPECTED_BODY_EN);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('English: an empty form is refused in English', async () => {
  const { context, page } = await visitor('/en/feedback/');
  try {
    await page.click('button:has-text("Send by email")');
    await page.locator('.problem').getByText('The form is empty. Answer at least one question.').waitFor();
    assert.deepEqual(await page.evaluate(() => window.clicked), []);
  } finally {
    await context.close();
  }
});

test('Both languages: hreflang and the language switch point at each other, noindex, not in llms.txt', async () => {
  for (const [here, there, lang, other] of [
    ['/pl/feedback/', '/en/feedback/', 'pl', 'en'],
    ['/en/feedback/', '/pl/feedback/', 'en', 'pl'],
  ]) {
    const { context, page } = await visitor(here);
    try {
      assert.equal(await page.locator('html').getAttribute('lang'), lang);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
      const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((nodes) =>
        Object.fromEntries(nodes.map((n) => [n.getAttribute('hreflang'), new URL(n.href).pathname])),
      );
      assert.equal(alternates[lang], here);
      assert.equal(alternates[other], there);
      assert.ok(
        (await page.locator(`.language-control a[href$="${there}"]`).count()) > 0,
        `${here} has no language switch to ${there}`,
      );
      assert.equal((await fetch(base + there)).status, 200);
      assert.equal((await fetch(`${base}${here}index.md`)).status, 404);
    } finally {
      await context.close();
    }
  }
  const llms = await (await fetch(`${base}/llms.txt`)).text();
  assert.ok(!llms.includes('/feedback/'), 'llms.txt lists the feedback page');
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  assert.ok(!sitemap.includes('/feedback/'), 'the sitemap lists the feedback page');
});

test('unsent answers are asked about before a link or a reload takes them', async () => {
  const { context, page } = await visitor();
  try {
    await page.waitForLoadState('networkidle');
    await page.fill('#feedback-good', 'Kalendarz');
    let asked = 0;
    page.on('dialog', (dialog) => {
      asked += 1;
      dialog.dismiss();
    });
    await page.click('footer a.brand');
    await page.waitForTimeout(500);
    assert.equal(asked, 1, 'the link left without asking');
    assert.ok(page.url().endsWith('/pl/feedback/'), `the page was left anyway: ${page.url()}`);
    assert.equal(await page.inputValue('#feedback-good'), 'Kalendarz');

    // A link that loads its page in full was cancelled and never asked about.
    await page.click('footer .language-control a[href*="/en/"]');
    await page.waitForTimeout(500);
    assert.equal(asked, 2, 'the language link did nothing');

    // Once the answers are in a mail there is nothing left to lose.
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /mail/i.test(b.textContent)).click());
    await page.click('footer a.brand');
    await page.waitForURL('**/pl/');
    assert.equal(asked, 2, 'asked again about answers that were already sent');
  } finally {
    await context.close();
  }
});

test('Back asks about unsent answers, and leaves once the answer is yes', async () => {
  const { context, page } = await visitor('/pl/');
  try {
    await page.waitForLoadState('networkidle');
    /* The page has no link to the form, so one is borrowed: it has to be
       reached inside the site for Back not to unload the page by itself. */
    await page.evaluate(() => {
      const link = document.querySelector('footer nav a, .more');
      link.setAttribute('href', '/pl/feedback/');
      link.removeAttribute('data-sveltekit-reload');
      window.sameDocument = true;
      link.click();
    });
    await page.waitForURL('**/pl/feedback/');
    assert.equal(await page.evaluate(() => window.sameDocument), true, 'the form was a full page load, so this proves nothing');
    await page.fill('#feedback-good', 'Kalendarz');
    const answers = ['dismiss', 'accept'];
    let asked = 0;
    page.on('dialog', (dialog) => dialog[answers[asked++]]?.().catch(() => {}));
    await page.evaluate(() => history.back());
    await page.waitForTimeout(700);
    assert.equal(asked, 1, 'Back did not ask');
    assert.ok(page.url().endsWith('/pl/feedback/'), `left after "stay": ${page.url()}`);
    assert.equal(await page.inputValue('#feedback-good'), 'Kalendarz');
    await page.evaluate(() => history.back());
    /* Not waitForURL: the address reads /pl/ for a moment before the undo. */
    await page.waitForTimeout(1500);
    assert.equal(asked, 2);
    assert.equal(page.url(), base + '/pl/', 'said yes to leaving and stayed');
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
