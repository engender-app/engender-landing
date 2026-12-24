/* Black-box tests for ticket 02, driven against the built site served as
   plain files. They assert what a visitor gets - the URL they land on, the
   language of the document, the theme the page is painted in, what survives a
   reload - and never reach into component internals or class names.

   Run with `npm test`, which builds first. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  createReporter,
  launchChromium,
  serveBuild,
} from "./browser-harness.mjs";
import { copyBlocks, sentences } from "./copy-source.mjs";

/* The origin the built pages name in their canonical and alternate links. It
   is provisional (spec, further notes), and changing it should be a deliberate
   edit here as well as in src/lib/site.ts. */
const SITE_ORIGIN = "https://engender.app";

/* The production Journal, on the origin it has to itself. Provisional in the
   same way, and decided by the Journal repository's ticket 01. The exact
   string is the assertion, for the reason given on JOURNAL_URL in
  src/lib/site.ts, and changing it there means changing it here. */
const JOURNAL_URL = "https://journal.engender.app/";

/* The public demo, on an origin of its own. The string is the assertion, as
   for the Journal above. It serves its first build at the v1.3.0 release, so
   these tests only read the link and never request it. */
const DEMO_URL = "https://demo.engender.app/";

/* What the demo link says, by language, and the note that describes it: the
   one thing the pair must say is that the journal behind it is a sample. */
const DEMO_LINK = {
  en: { name: "Try the demo", note: "a sample journal, already filled in" },
  pl: { name: "Zajrzyj do testowego dziennika", note: "z przykładowymi wpisami" },
};

/* The Journal again, asked to offer to install itself: a browser installs an
   app only from its own origin, so the install has to happen there. */
const JOURNAL_INSTALL_URL = `${JOURNAL_URL}?install`;

/* The public source, written out here for the same reason as the Journal above:
   the string is the assertion. It is the only link on the site that goes
   anywhere but this origin and the Journal's. */
const SOURCE_URL = "https://github.com/engender-app/engender";

/* The IndexNow key, written out for the reason SITE_ORIGIN is. */
const INDEXNOW_KEY = "7839d22266f407bd356c523bb17e7908";

/** The product's name is lowercase in both languages. */
const SITE_NAME = { en: "engender", pl: "engender" };

/** The four Android channels, in the order the page lists them. The order is
    the opinion: the three that do not report an install to Google come first,
    alphabetically among themselves because nothing separates them, and Google
    Play comes last. The copy says so out loud rather than leaving the position
    to carry it. */
const CHANNELS = ["Aurora", "F-Droid", "Obtainium", "Google Play"];
const RELEASES_URL = `${SOURCE_URL}/releases/latest`;
/* The live channels and where each links. F-Droid's address carries the
   application ID, so a link to some other package fails here. */
const FDROID_URL = "https://f-droid.org/packages/dev.engender.app/";
const LIVE_CHANNELS = { "F-Droid": FDROID_URL, Obtainium: RELEASES_URL };

/** What a reader sees of the acquisition section, per language. */
const ACQUISITION = {
  en: {
    heading: "How to get it",
    action: "Start today",
    status: "Not available yet.",
    released: "Released.",
  },
  pl: {
    heading: "Jak pobrać",
    action: "Zacznij dziś",
    status: "Jeszcze niedostępne.",
    released: "Dostępne.",
  },
};

const buildDirectory = fileURLToPath(new URL("../build", import.meta.url));
const { server, base } = await serveBuild(buildDirectory);
const browser = await launchChromium();
const { ok, fail, finish } = createReporter();

const tests = [];
const test = (name, run) => tests.push({ name, run });

/** One visitor: their browser language, their system colour scheme, and
    whether scripting works for them at all. */
async function visitor({
  locale = "en-US",
  colorScheme = "light",
  javaScriptEnabled = true,
}) {
  const context = await browser.newContext({
    locale,
    colorScheme,
    javaScriptEnabled,
  });

  /* Records the theme the document was painted in at its first frame. A theme
     applied after hydration would be recorded here as the wrong one, which is
     the flash a person would have seen. */
  await context.addInitScript(() => {
    requestAnimationFrame(() => {
      Object.assign(window, {
        firstFrameTheme: getComputedStyle(document.documentElement)
          .getPropertyValue("--theme")
          .trim(),
      });
    });
  });

  const page = await context.newPage();
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  return { context, page, requests };
}

/** What the visitor is looking at: the theme the cascade settled on, whichever
    of the media query or a stored choice decided it. */
const themeNow = (page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--theme")
      .trim(),
  );

/** The theme at the first frame. The wait matters: `load` can fire before the
    first frame has been produced. */
async function firstFrameTheme(page) {
  await page.waitForFunction(() => window.firstFrameTheme !== undefined);
  return page.evaluate(() => window.firstFrameTheme);
}

const documentLanguage = (page) =>
  page.evaluate(() => document.documentElement.lang);

/** The acquisition section, found by the heading a reader sees rather than by
    its position among the sections or by a class name. */
const acquisitionSection = (page, locale) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: ACQUISITION[locale].heading }),
  });

/** The channel list's rows. The section also holds the iPhone steps, a list
    of its own, so this picks the list that names Google Play. */
const channelEntries = (section) =>
  section.getByRole("list").filter({ hasText: "Google Play" }).getByRole("listitem");

/** Presses Tab until the named control holds focus, and says whether it ever
    did. Reaching a control this way is the claim - that somebody arriving by
    keyboard alone gets there - which `.focus()` would assume rather than test.
    Focus is dropped first so that each call means "reachable from the top of
    the document" rather than "reachable from wherever the last one stopped".
    The cap is a runaway guard, not a budget: the header has few stops. */
async function tabTo(page, name, limit = 20) {
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return "";
      return (el.getAttribute("aria-label") || el.textContent || "").trim();
    });
    if (focused === name) return true;
  }
  return false;
}

/** How far a page spills past the viewport sideways. Zero is the only passing
    answer, and base.css deliberately declines to clip overflow at the body so
    that this measurement can still see a layout that broke. */
const sidewaysOverflow = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

/** The contrast ratios the palette produces, read from the page rather than
    from the stylesheet, so a token that moved is measured where it lands.
    Also reports whether the two gradient-painted headings are still large
    enough to be judged against the looser large-text bar. */
async function contrastTokens(page) {
  return page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);

    /* Painted rather than parsed, and that is the whole point of it. Reading
       the digits out of a serialised colour is only safe while every colour
       serialises as `rgb(0-255)`, and this palette's do not: a resolved
       `color-mix(in srgb, ...)` comes back as `color(srgb 0.87 0.92 0.95)` and
       a resolved `color-mix(in oklab, ...)` as `oklab(0.36 0.03 -0.02)`, both
       on scales a 0-255 reader turns into approximately black. Every token
       defined as a mix - --outline, --outline-strong, --accent-ink, the ink
       field's own secondary text - was measured as black on its own
       background, which failed absurdly in one theme and passed for entirely
       the wrong reason in the other.

       So the browser is asked to paint the colour and the pixel is read back.
       One code path for every colour space, now and for whatever the palette
       is written in later. */
    const paintToRgb = (value) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      /* A sentinel first, because an unparseable fillStyle is ignored rather
         than thrown: without this, a colour canvas cannot read would silently
         measure as the previous fill and the test would pass on a colour that
         is not on the page. */
      context.fillStyle = "#000000";
      context.fillStyle = value;
      if (
        context.fillStyle === "#000000" &&
        !/^(#000000|rgb\(0, 0, 0\)|black)$/.test(value)
      ) {
        throw new Error(`canvas could not read the colour ${value}`);
      }
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };

    /* Resolves any CSS colour to rgb by letting the browser do it, in two
       steps: an element resolves the var() references and the cascade, then
       the canvas above resolves the colour space. A token that got renamed
       resolves to the empty string, which would silently inherit some other
       colour and quietly pass, so it throws instead. */
    const colorToRgb = (value) => {
      if (!value)
        throw new Error("a colour token resolved to nothing; was one renamed?");
      const probe = document.createElement("span");
      probe.style.color = value;
      document.body.append(probe);
      const rgb = getComputedStyle(probe).color;
      probe.remove();
      return paintToRgb(rgb);
    };

    const luminance = ([r, g, b]) => {
      const channel = (n) => {
        const v = n / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };

    const ratio = (front, back) => {
      const [bright, dark] = [luminance(front), luminance(back)].sort(
        (a, b) => b - a,
      );
      return (bright + 0.05) / (dark + 0.05);
    };

    const token = (name) => root.getPropertyValue(name).trim();
    const bg = colorToRgb(token("--bg"));
    const surface = colorToRgb(token("--surface"));
    const surface2 = colorToRgb(token("--surface-2"));
    const text = colorToRgb(token("--text"));
    const text2 = colorToRgb(token("--text-2"));
    const accent = colorToRgb(token("--accent"));
    const accentInk = colorToRgb(token("--accent-ink"));
    const onAccent = colorToRgb(token("--on-accent"));
    /* The two ink fields, which are the same values in both themes by design
       (base.css: ink does not change with the paper). Measured in both runs
       anyway, because a test that trusts a comment is not a test. */
    const fieldRose = colorToRgb(token("--field-rose"));
    const fieldBlue = colorToRgb(token("--field-blue"));
    const onField = colorToRgb(token("--on-field"));

    /* Nothing on this page is painted through a gradient any more, so nothing
       claims the 3:1 large-text bar on the strength of being display-sized.
       Every pair below is body text against its own ground at 4.5:1. This
       list is the reason the redesign could drop the scrim: with the aura
       gone, what is behind a word is a token again. */
    return {
      textOnBg: ratio(text, bg),
      text2OnBg: ratio(text2, bg),
      textOnSurface: ratio(text, surface),
      text2OnSurface: ratio(text2, surface),
      textOnSurface2: ratio(text, surface2),
      text2OnSurface2: ratio(text2, surface2),
      onAccentOnAccent: ratio(onAccent, accent),
      onAccentOnAccentInk: ratio(onAccent, accentInk),
      accentInkOnBg: ratio(accentInk, bg),
      onFieldOnRose: ratio(onField, fieldRose),
      onFieldOnBlue: ratio(onField, fieldBlue),
    };
  });
}

// Language: where a first visit lands

for (const [locale, expected] of [
  ["en-US", "en"],
  ["pl-PL", "pl"],
  ["de-DE", "en"],
]) {
  test(`a first visit from ${locale} lands on /${expected}/`, async () => {
    const { context, page } = await visitor({ locale });
    try {
      await page.goto(`${base}/`);
      await page.waitForURL(`${base}/${expected}/`);
      assert.equal(await documentLanguage(page), expected);
    } finally {
      await context.close();
    }
  });
}

test("each language is a stable location that serves itself", async () => {
  const { context, page } = await visitor({ locale: "de-DE" });
  try {
    for (const locale of ["en", "pl"]) {
      const response = await page.goto(`${base}/${locale}/`);
      assert.equal(response.status(), 200);
      assert.equal(
        page.url(),
        `${base}/${locale}/`,
        "a direct visit is not redirected away",
      );
      assert.equal(await documentLanguage(page), locale);
      assert.equal(
        await page.locator("main h1").innerText(),
        SITE_NAME[locale],
      );
    }
  } finally {
    await context.close();
  }
});

test("each language points at the other one and at the gateway", async () => {
  /* Scripting off, so the gateway can be read rather than redirecting out from
     under the assertions. These are static tags either way. */
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    for (const [path, canonical] of [
      ["/en/", `${SITE_ORIGIN}/en/`],
      ["/pl/", `${SITE_ORIGIN}/pl/`],
      ["/", `${SITE_ORIGIN}/`],
    ]) {
      await page.goto(base + path);
      const alternates = await page.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll("link[rel=alternate][hreflang]")].map(
            (link) => [
              link.getAttribute("hreflang"),
              link.getAttribute("href"),
            ],
          ),
        ),
      );
      assert.deepEqual(alternates, {
        en: `${SITE_ORIGIN}/en/`,
        pl: `${SITE_ORIGIN}/pl/`,
        "x-default": `${SITE_ORIGIN}/`,
      });
      assert.equal(
        await page.getAttribute("link[rel=canonical]", "href"),
        canonical,
      );
    }
  } finally {
    await context.close();
  }
});

// Language: the visible control, and what it leaves behind

test("the language control switches language and is remembered", async () => {
  const { context, page } = await visitor({ locale: "en-US" });
  try {
    await page.goto(`${base}/en/`);
    await page.getByRole("link", { name: "Polski" }).click();
    await page.waitForURL(`${base}/pl/`);
    assert.equal(await documentLanguage(page), "pl");

    // The browser still asks for English; the choice made here outranks it.
    await page.goto(`${base}/`);
    await page.waitForURL(`${base}/pl/`);
  } finally {
    await context.close();
  }
});

test("reading a link to the other language is not a choice to switch", async () => {
  const { context, page } = await visitor({ locale: "en-US" });
  try {
    await page.goto(`${base}/en/`);
    await page.getByRole("link", { name: "Polski" }).click();
    await page.waitForURL(`${base}/pl/`);

    // Somebody sends this person an English link. Reading it must not throw
    // away the Polish they chose.
    await page.goto(`${base}/en/`);
    await page.goto(`${base}/`);
    await page.waitForURL(`${base}/pl/`);
  } finally {
    await context.close();
  }
});

// Theme: where a first visit starts, and the control that overrides it

for (const scheme of ["dark", "light"]) {
  test(`a first visit with a ${scheme} system theme starts ${scheme}`, async () => {
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.goto(`${base}/en/`);
      assert.equal(await firstFrameTheme(page), scheme);
      assert.equal(await themeNow(page), scheme);
    } finally {
      await context.close();
    }
  });
}

test("the theme control overrides the system theme and is remembered", async () => {
  const { context, page } = await visitor({ colorScheme: "light" });
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Dark" }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");

    await page.reload();
    assert.equal(await themeNow(page), "dark");
    await page.waitForLoadState("networkidle");
    assert.equal(
      await page
        .getByRole("button", { name: "Dark" })
        .getAttribute("aria-pressed"),
      "true",
      "the control showed a different choice than the page was using",
    );

    // And it travels with the person to the other language, same origin.
    await page.goto(`${base}/pl/`);
    assert.equal(await themeNow(page), "dark");
  } finally {
    await context.close();
  }
});

test("a reload with a stored dark choice never paints light", async () => {
  const { context, page } = await visitor({ colorScheme: "light" });
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Dark" }).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");

    await page.reload();
    assert.equal(
      await firstFrameTheme(page),
      "dark",
      "the first frame after a reload was light",
    );
    assert.equal(
      await themeNow(page),
      "dark",
      "the theme changed after the page painted",
    );
  } finally {
    await context.close();
  }
});

test("each theme button sets its own theme, and pressing the current one does nothing", async () => {
  const { context, page } = await visitor({ colorScheme: "dark" });
  try {
    await page.route("**/splash/*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    /* A press waits up to 400ms for the other theme's pictures before it
       swaps, so the theme is read once that wait is over and the swap is done.
       The pictures are held back here, because a slow machine did the same and
       the theme was read too early. */
    const press = async (name) => {
      await page.getByRole("button", { name }).click();
      await page.waitForTimeout(600);
      await page.waitForFunction(() => !("themeSwap" in document.documentElement.dataset));
      return themeNow(page);
    };
    assert.equal(await press("Light"), "light");
    /* It was one switch, so a second press on Light turned the page dark. */
    assert.equal(await press("Light"), "light", "pressing Light on the light page changed the theme");
    assert.equal(await press("Dark"), "dark");
  } finally {
    await context.close();
  }
});

// Acquisition: one action, and honest status for everything else

for (const locale of ["en", "pl"]) {
  test(`${locale}: the actions on the page, and where each one goes`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);

      /* Start journal appears twice, at the top for someone arriving
         convinced and in the acquisition section for someone who has just
         read their way to a decision, and both carry the bare URL and nothing
         else. The install link sits second, after it (2026-11-25).

         Since 2026-12-01 the splash names no Android store and no source
         link: its third button jumps to the channel list, which explains the
         stores, because most readers have never heard of them. */
      const links = await page
        .locator("main a")
        .evaluateAll((found) => found.map((a) => a.href));
      assert.deepEqual(
        links,
        [
          JOURNAL_URL,
          JOURNAL_INSTALL_URL,
          `${base}/${locale}/#get-it`, // Get it on Android
          `${base}/${locale}/#iphone`, // Get it on iPhone
          DEMO_URL, // the quieter second way in, under the three actions
          `${base}/${locale}/privacy/`,
          JOURNAL_URL,
          FDROID_URL, // the two live rows in the channel list
          RELEASES_URL,
        ],
        "main offered something besides the splash actions, the privacy page and Start journal",
      );

      /* The iPhone button lands on three steps for the Home Screen, with
         nothing to tap in them (2026-12-06). */
      const iphone = page.locator("#iphone");
      assert.equal(await iphone.locator("h3").count(), 1, "the iPhone steps have no heading");
      assert.equal(await iphone.locator("ol > li").count(), 3, "the iPhone steps are not three");
      assert.equal(await iphone.locator("a").count(), 0, "the iPhone steps carry a link");

      const demo = page.getByRole("link", { name: DEMO_LINK[locale].name });
      assert.equal(await demo.count(), 1, "the demo link is on the page once");
      assert.equal(await demo.getAttribute("href"), DEMO_URL);
      assert.equal(await demo.getAttribute("target"), null, "the demo opened a second tab");
      assert.equal(
        await demo.evaluate((link) => document.getElementById(link.getAttribute("aria-describedby"))?.textContent),
        DEMO_LINK[locale].note,
        "the demo link is not described by its note",
      );

      const actions = page.getByRole("link", {
        name: ACQUISITION[locale].action,
      });
      assert.equal(
        await actions.count(),
        2,
        "Start journal is the splash action and the closing one",
      );
      for (const action of await actions.all()) {
        assert.equal(
          await action.getAttribute("href"),
          JOURNAL_URL,
          "the Journal link carries something it should not, or points somewhere else",
        );
        assert.equal(
          await action.getAttribute("target"),
          null,
          "the action opened a second tab",
        );
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: a channel that is not live is status text, never a link`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);
      const section = acquisitionSection(page, locale);

      const entries = channelEntries(section);
      assert.equal(
        await entries.count(),
        CHANNELS.length,
        "the channel list changed length",
      );

      /* F-Droid and Obtainium are live; Aurora and Google Play wait on the
         Play listing. */
      for (const [index, name] of CHANNELS.entries()) {
        const entry = entries.nth(index);
        if (name in LIVE_CHANNELS) {
          assert.ok(
            (await entry.innerText()).includes(ACQUISITION[locale].released),
            `${name} did not say it is released`,
          );
          assert.equal(
            await entry.getByRole("link").getAttribute("href"),
            LIVE_CHANNELS[name],
          );
          continue;
        }
        const text = await entry.innerText();
        assert.ok(
          text.startsWith(name),
          `channel ${index + 1} was not ${name}`,
        );
        assert.ok(
          text.includes(ACQUISITION[locale].status),
          `${name} did not say whether it works yet`,
        );
        assert.equal(
          await entry.getByRole("link").count(),
          0,
          `${name} rendered as a link while there is nothing behind it`,
        );
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: Aurora names the Play build and Obtainium names its source`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);
      const entries = channelEntries(acquisitionSection(page, locale));

      const aurora = await entries.nth(CHANNELS.indexOf("Aurora")).innerText();
      assert.ok(
        aurora.includes("Google Play"),
        "Aurora was described without saying which build it installs",
      );

      /* The source, and only the source. Obtainium's artifact-name matching is
         deliberately not on the page: how to point a package manager at a
         repository is that package manager's documentation, and this section
         is about the product. */
      const obtainium = await entries
        .nth(CHANNELS.indexOf("Obtainium"))
        .innerText();
      assert.ok(
        obtainium.includes("GitHub"),
        "Obtainium was described without naming its source",
      );
    } finally {
      await context.close();
    }
  });

  test(`${locale}: Google Play is listed last, and the page says why`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);
      const section = acquisitionSection(page, locale);

      /* The opinion is the point of the ordering, so a silent reorder back to
         alphabetical has to fail here rather than pass quietly. */
      const entries = channelEntries(section);
      const last = await entries.nth(CHANNELS.length - 1).innerText();
      assert.ok(
        last.startsWith("Google Play"),
        "Google Play was not the last channel listed",
      );

      const play = await entries
        .nth(CHANNELS.indexOf("Google Play"))
        .innerText();
      assert.ok(
        play.includes("Google"),
        "the Play entry did not say what installing from Play tells Google",
      );
    } finally {
      await context.close();
    }
  });
}

// Isolation: what the site writes, and what it talks to

test("the site keeps to its own origin and its own storage", async () => {
  const { context, page, requests } = await visitor({ locale: "pl-PL" });
  try {
    await page.goto(`${base}/`);
    await page.waitForURL(`${base}/pl/`);
    await page.getByRole("button", { name: "Ciemny" }).click();
    await page.getByRole("link", { name: "English" }).click();
    await page.waitForURL(`${base}/en/`);

    const foreign = requests.filter((url) => !url.startsWith(base));
    assert.deepEqual(
      foreign,
      [],
      "the page requested something off this origin",
    );

    /* Both instances of the one outbound link (the splash action and the
       acquisition section's, since ticket 09), and this is the list of them.
       A language or theme choice reaching the Journal would have to ride on
       an outbound link, so anyone adding another has to come here and say
       what it carries. This person chose dark and then English, and neither
       choice appears in what either link asks for. */
    const outbound = await page.evaluate(() =>
      [...document.querySelectorAll("a[href]")]
        .map((link) => link.href)
        .filter((href) => new URL(href).origin !== location.origin),
    );
    /* Three now: Start journal twice, and the source repository once. The
       source link is the only one that leaves for anywhere but the Journal, and
       it carries rel="noopener" and no referrer - the document-wide referrer
       policy in app.html is what makes that true of every link here, so
       following it tells GitHub nothing about which page it came from. */
    /* Seven, and every one deliberate: Start journal twice, the install link
       and the demo beside the first, the two live channels in the channel list, and the
       source in the footer. The channel and source links carry
       rel="noopener"; the Journal, install and demo links are plain links in
       this tab. The document-wide referrer policy in app.html means following
       any of them tells the far end nothing about which page it came
       from. */
    assert.deepEqual(outbound, [
      JOURNAL_URL,
      JOURNAL_INSTALL_URL,
      DEMO_URL,
      JOURNAL_URL,
      FDROID_URL,
      RELEASES_URL,
      SOURCE_URL,
    ]);

    assert.equal(
      await page.evaluate(() => document.cookie),
      "",
      "the site set a cookie",
    );
    assert.equal((await context.cookies()).length, 0);

    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(keys, ["gd-landing-language", "gd-landing-theme"]);
  } finally {
    await context.close();
  }
});

// Layout: Polish runs longer than English, and no page may grow sideways

/* Ticket 09's acceptance: Polish text lengths do not break any layout. The
   measurable form of "broken" is a page wider than its viewport, which is
   why base.css deliberately does not clip overflow at the body - a clip
   there would hide from this loop the exact failure it exists to catch.
   Both languages run so a regression names the language it broke in. */
for (const locale of ["en", "pl"]) {
  test(`${locale}: no page grows wider than a phone`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      for (const suffix of Object.values(PAGE_PATHS)) {
        await page.goto(`${base}/${locale}/${suffix}`);
        assert.equal(
          await sidewaysOverflow(page),
          0,
          `/${locale}/${suffix} scrolls sideways at 390px`,
        );
      }
    } finally {
      await context.close();
    }
  });
}

// Accessibility and keyboard use (ticket 10)

for (const locale of ["en", "pl"]) {
  test(`${locale}: keyboard can operate language and theme controls`, async () => {
    const { context, page } = await visitor({
      locale: locale === "pl" ? "pl-PL" : "en-US",
    });
    try {
      await page.goto(`${base}/${locale}/`);
      /* goto resolves on the load event, but the app hydrates through dynamic
         imports that finish after it, and until they do the theme buttons are
         on screen without their behaviour - app.html reveals them by setting
         data-js, which happens long before the component is listening. Waiting
         for the network to fall quiet waits for those imports. Without this the
         Space below lands on an inert button roughly one run in seven. */
      await page.waitForLoadState("networkidle");

      const oppositeLanguage = locale === "en" ? "Polski" : "English";
      const expectedPath = locale === "en" ? "/pl/" : "/en/";
      const darkLabel = locale === "en" ? "Dark" : "Ciemny";

      /* The theme control goes first, on the page as it was loaded. Switching
         language is a full document load, and pressing a theme button on the
         far side of one races the script that gives it its behaviour: the
         button is on screen as soon as app.html sets data-js, but does not
         answer until the component has hydrated. That race belongs to the
         test, not to the person, so it is simply avoided here. */
      assert.ok(
        await tabTo(page, darkLabel),
        `Tab never reached the theme buttons: ${darkLabel}`,
      );

      const ring = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement);
        return {
          width: Number.parseFloat(style.outlineWidth),
          line: style.outlineStyle,
        };
      });
      assert.ok(
        ring.width >= 1 && ring.line !== "none",
        "focused control had no visible focus ring",
      );

      await page.keyboard.press("Space");
      await page.waitForFunction(() => document.documentElement.dataset.theme);
      assert.equal(
        await themeNow(page),
        "dark",
        "Space on the dark button did not apply dark",
      );

      // Then the language link, whose whole point is that it navigates.
      assert.ok(
        await tabTo(page, oppositeLanguage),
        `Tab never reached: ${oppositeLanguage}`,
      );
      await page.keyboard.press("Enter");
      await page.waitForURL(`${base}${expectedPath}`);
    } finally {
      await context.close();
    }
  });

  test(`${locale}: landmarks and control names are meaningful to assistive tech`, async () => {
    const { context, page } = await visitor({
      locale: locale === "pl" ? "pl-PL" : "en-US",
    });
    try {
      await page.goto(`${base}/${locale}/`);
      /* Asked for by role and by name throughout, because that is the page as
         a screen reader receives it. A <footer> that drifted inside a section
         would stop being a contentinfo while still being a <footer>, and
         querying the tag would keep passing; asking for the role does not.

         contentinfo rather than banner since ticket 03: the chrome moved from a
         sticky header to a bar fixed at the foot, so the controls live in the
         page's footer and that is the landmark they belong to. */
      const languageLabel = locale === "en" ? "Language" : "Język";
      const themeLabel = locale === "en" ? "Theme" : "Motyw";

      await page.getByRole("contentinfo").waitFor();
      await page.getByRole("main").waitFor();

      assert.equal(
        await page.getByRole("navigation", { name: languageLabel }).count(),
        1,
        `no navigation region announces itself as ${languageLabel}`,
      );
      assert.equal(
        await page
          .getByRole("heading", { level: 1, name: SITE_NAME[locale] })
          .count(),
        1,
        "the page opens without a level-one heading a reader can land on",
      );

      // Both languages are offered by name, in their own language, on every page.
      for (const name of ["English", "Polski"]) {
        assert.equal(
          await page.getByRole("link", { name, exact: true }).count(),
          1,
          `no link offers the ${name} version by name`,
        );
      }

      const theme = page.getByRole("group", { name: themeLabel, exact: true });
      assert.equal(await theme.count(), 1, `no group announces itself as ${themeLabel}`);
      assert.equal(await theme.getByRole("button").count(), 2, "the theme group is not two buttons");
      const pause = locale === "en" ? "Pause the flags" : "Zatrzymaj flagi";
      assert.equal(await page.getByRole("button", { name: pause }).count(), 1, "nothing offers to stop the flag cycle");
    } finally {
      await context.close();
    }
  });
}

/* Contrast is a property of the palette, not of the viewport: enlarging text
   cannot change what --ink over --page resolves to. So the ratios are checked
   once per theme, and the thing that enlarging text really does endanger -
   the layout - is checked separately below. */
for (const scheme of ["light", "dark"]) {
  test(`${scheme}: text holds its contrast against the surfaces behind it`, async () => {
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.goto(`${base}/en/`);
      /* Read back the theme the cascade actually settled on. Without this the
         dark run would still pass having measured the light palette. */
      assert.equal(
        await themeNow(page),
        scheme,
        `asked for ${scheme} and got the other palette`,
      );

      const ratios = await contrastTokens(page);
      for (const [pair, found] of Object.entries(ratios)) {
        assert.ok(
          found >= 4.5,
          `${pair} contrast too low: ${found.toFixed(2)}, needs 4.5`,
        );
      }

      /* No 3:1 exemptions here, deliberately. The old page had two headings
         painted through a gradient and claiming the large-text bar their
         display size earned them; this one paints every word in a token and
         clears 4.5:1 for all of them, including the two headings, so there is
         no size threshold left for a later edit to quietly fall below. */
    } finally {
      await context.close();
    }
  });
}

test("reduced motion disables the moving parts rather than shortening them", async () => {
  const { context, page } = await visitor({});
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${base}/en/`);

    /* Motion is only observable as computed style, so this test reads style
       where the others read behaviour. What it asks for is still addressed by
       role and name wherever a role exists; the motif is decorative and
       aria-hidden, so it has no accessible name to ask for and stays a
       class. */
    /* The nameplate rather than the h1: ticket 03 took the drawn wordmark out
       of the splash at Alicja's asking, so the h1 is visually hidden and the
       entrance runs on the block that is actually seen. */
    const heading = page.locator("main .nameplate");
    const action = page
      .getByRole("link", { name: ACQUISITION.en.action })
      .first();
    const android = page
      .getByRole("link", { name: "Get it on Android" })
      .first();

    const animationOf = (locator) =>
      locator.evaluate((node) => getComputedStyle(node).animationName);
    const transitionOf = (locator) =>
      locator.evaluate((node) => getComputedStyle(node).transitionProperty);

    const reduced = {
      hero: await animationOf(heading),
      sun: await page
        .locator(".splash .sun")
        .evaluate((node) => getComputedStyle(node).animationName),
      /* Counted, not read: with reduced motion a flag change replaces the
         rule's one layer outright, so there is never a second one to compute a
         style on. */
      layers: await page.locator(".rule").first().locator(".layer").count(),
      ctaTransition: await transitionOf(action),
      androidTransition: await transitionOf(android),
    };

    assert.equal(
      reduced.hero,
      "none",
      "the splash entrance still runs with reduced motion",
    );
    /* Both infinite loops, and both must be off rather than fast. A 1ms
       infinite loop is a strobe, which is the failure mode this pair exists
       to catch. */
    assert.equal(
      reduced.sun,
      "none",
      "the motif still breathes with reduced motion",
    );
    assert.equal(
      reduced.layers,
      1,
      "a rule is still sweeping with reduced motion",
    );
    assert.ok(
      !reduced.ctaTransition.includes("transform"),
      "CTA still transitions transform with reduced motion",
    );
    assert.ok(
      !reduced.androidTransition.includes("transform"),
      "the Android button still transitions transform with reduced motion",
    );

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const animated = await page.evaluate(() => ({
      hero: getComputedStyle(document.querySelector("main .nameplate"))
        .animationName,
      sun: getComputedStyle(document.querySelector(".splash .sun"))
        .animationName,
    }));

    assert.ok(
      animated.hero.includes("rise"),
      "the entrance did not return with motion allowed",
    );
    assert.ok(
      animated.sun.includes("breathe"),
      `the motif did not start breathing with motion allowed: ${animated.sun}`,
    );
  } finally {
    await context.close();
  }
});

// Without scripting

test("without scripting the page reads, in the system theme", async () => {
  const { context, page } = await visitor({
    locale: "pl-PL",
    colorScheme: "dark",
    javaScriptEnabled: false,
  });
  try {
    await page.goto(`${base}/pl/`);
    assert.equal(await documentLanguage(page), "pl");
    /* One section per heading. The features act is no longer split by the
       privacy act; the careful controls that followed it belong to privacy. */
    assert.equal(
      await page.locator("main section").count(),
      sectionHeadings("pl").length,
    );
    assert.equal(
      await themeNow(page),
      "dark",
      "a dark system theme got a light page",
    );
    assert.equal(
      await page.locator(".theme-control").isVisible(),
      false,
      "a theme control that cannot work was left on screen",
    );
    assert.equal(
      await page
        .getByRole("link", { name: ACQUISITION.pl.action })
        .first()
        .getAttribute("href"),
      JOURNAL_URL,
      "the splash action needed scripting to work",
    );

    await page.getByRole("link", { name: "English" }).click();
    await page.waitForURL(`${base}/en/`);
    assert.equal(await documentLanguage(page), "en");

    // The gateway is a page with two links when nothing can redirect from it.
    await page.goto(`${base}/`);
    assert.equal(await page.getByRole("link", { name: "Polski" }).count(), 1);
  } finally {
    await context.close();
  }
});

// Crawl policy: what sits beside the pages (ticket 14)

/* The page list, derived a second time from the built files. The derivation
   is the same shape the generator uses, so a bug in the shape itself would
   pass both sides; what this catches is a sitemap gone stale, or a generator
   that stopped running or skipped a page. */
async function builtPagePaths() {
  const entries = await readdir(buildDirectory, { recursive: true });
  return entries
    .filter((entry) => entry.split("/").pop() === "index.html")
    .filter((entry) => !entry.split("/").includes("_app"))
    .map((entry) => "/" + entry.slice(0, -"index.html".length))
    .sort();
}

/* The pages for the people given their link rather than for search: the
   tester feedback page, in both languages. Written out for the reason SITE_ORIGIN
   is; UNLISTED_PAGES in src/lib/site.ts is the other side. */
const UNLISTED = ["/pl/feedback/", "/en/feedback/"];

/** Rewrites build/ into one flavour or the other, with the same script
    `npm run build` ends on. The script is deterministic, so flipping back
    restores exactly what the build produced. */
const crawlPolicy = (flavour) =>
  execFileSync(process.execPath, ["scripts/crawl-policy.mjs"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, SITE_ENV: flavour },
  });

const NOINDEX = '<meta name="robots" content="noindex">';

const fetchText = async (path) => {
  const response = await fetch(base + path);
  return {
    status: response.status,
    body: response.ok ? await response.text() : "",
  };
};

test("a build not marked production is excluded from indexing", async () => {
  crawlPolicy("preview");

  for (const path of await builtPagePaths()) {
    const { body } = await fetchText(path);
    assert.ok(body.includes(NOINDEX), `${path} was served without a noindex`);
  }

  const robots = await fetchText("/robots.txt");
  assert.equal(
    robots.status,
    200,
    "a preview build shipped without a robots policy",
  );
  assert.ok(
    !robots.body.includes("Sitemap:"),
    "a preview build advertised a sitemap",
  );
  assert.ok(
    !/^Disallow: \/$/m.test(robots.body),
    "the preview blocked crawling, which would hide the noindex that does the excluding",
  );

  assert.equal(
    (await fetchText(`/${INDEXNOW_KEY}.txt`)).status,
    404,
    "a preview build kept the IndexNow key",
  );
  assert.equal(
    (await fetchText("/sitemap.xml")).status,
    404,
    "a preview build kept a sitemap",
  );
});

test("a production build is indexable, sitemap and robots in agreement", async () => {
  try {
    crawlPolicy("production");

    // The worse direction of the two: production carrying the exclusion.
    // Only an unlisted page keeps it, and that one must.
    for (const path of await builtPagePaths()) {
      const { body } = await fetchText(path);
      if (UNLISTED.includes(path)) {
        assert.ok(body.includes(NOINDEX), `${path} is unlisted but lost its noindex in production`);
        continue;
      }
      assert.ok(
        !/noindex/.test(body),
        `${path} carried a noindex into production`,
      );
    }

    const robots = await fetchText("/robots.txt");
    assert.equal(
      robots.status,
      200,
      "production shipped without a robots policy",
    );
    assert.ok(
      !/^Disallow: \/$/m.test(robots.body),
      "production robots.txt blocked crawling",
    );
    assert.ok(
      robots.body.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`),
      "robots.txt does not point at the sitemap",
    );

    /* Search and AI discovery ticket 01: the AI crawlers are named and let
       in, search and training alike, in one group that allows everything. */
    for (const agent of ["OAI-SearchBot", "GPTBot", "Claude-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
      assert.ok(
        new RegExp(`^User-agent: ${agent}$`, "m").test(robots.body),
        `robots.txt does not name ${agent}`,
      );
    }
    assert.ok(/^Allow: \/$/m.test(robots.body), "the AI crawler group allows nothing");

    // IndexNow checks the key against this file before it trusts a ping.
    const key = await fetchText(`/${INDEXNOW_KEY}.txt`);
    assert.equal(key.status, 200, "production does not serve its IndexNow key");
    assert.equal(key.body, INDEXNOW_KEY);

    const sitemap = await fetchText("/sitemap.xml");
    assert.equal(sitemap.status, 200, "production build has no sitemap");
    const listed = [...sitemap.body.matchAll(/<loc>([^<]*)<\/loc>/g)]
      .map(([, url]) => url)
      .sort();

    // Exactly the pages the built site has but the unlisted ones, on the
    // production origin, and never with a language missing.
    assert.deepEqual(
      listed,
      (await builtPagePaths())
        .filter((path) => !UNLISTED.includes(path))
        .map((path) => SITE_ORIGIN + path),
    );
    for (const locale of ["en", "pl"]) {
      assert.ok(
        listed.includes(`${SITE_ORIGIN}/${locale}/`),
        `the sitemap lost /${locale}/`,
      );
    }

    // Agreement the way a crawler sees it: everything listed is served.
    for (const url of listed) {
      const { status } = await fetchText(url.slice(SITE_ORIGIN.length));
      assert.equal(
        status,
        200,
        `${url} is in the sitemap but not in the build`,
      );
    }
  } finally {
    // Leave build/ the way `npm run build` produced it.
    crawlPolicy("preview");
  }
});

// The copy: what publishes, what stays staged, and what it says

/** The landing page's section headings, by what the section is. Named rather
    than positional, the way CHANNELS.indexOf is used above, so that inserting
    a section does not silently retarget the locator that finds another one.
    Acquisition keeps its heading in ACQUISITION, where it already was. */
const HEADINGS = {
  en: {
    privacy: "What it protects from, and what it doesn't",
    tour: "The screens",
    features: "Features",
    acquisition: ACQUISITION.en.heading,
    questions: "Questions",
    support: "Who made this",
  },
  pl: {
    privacy: "Przed czym chroni, a przed czym nie",
    tour: "Ekrany",
    features: "Funkcje",
    acquisition: ACQUISITION.pl.heading,
    questions: "Pytania",
    support: "Kto to robi",
  },
};

/** The order a reader meets them in, at the level each one is set. Written out
    rather than counted, so that a section quietly disappearing fails here and
    names itself.

    Ticket 03 reordered this and changed one level. Privacy moved from third to
    fourth: it used to be one handoff paragraph two sections above eight
    placeholder frames, and it is a full act now that lands immediately before
    the careful controls, so the threat model is read before the controls that
    answer it. And "the screens" stopped being a section of its own - the eight
    frames moved into the feature groups they illustrate - so its heading is
    now the frame disclosure inside the features act, one level down.

    The 2026-12-02 restructure took out the promise strip and "What this is",
    which restated the hero and the features, moved the tour to the Guide, and
    put "Who made this" before the acquisition, since who makes the app and
    why it is free are part of deciding to install it. */
const SECTION_ORDER = [
  "features",
  "privacy",
  "support",
  "acquisition",
  "questions",
];
const sectionHeadings = (locale) =>
  SECTION_ORDER.map((section) => HEADINGS[locale][section]);

/** The privacy page's own title, which is also the text of the link the
    landing page offers to it. */
const PRIVACY_TITLE = {
  en: "Privacy policy",
  pl: "Polityka prywatności",
};

/** The hero headline, which is the one piece of the overview copy that is not
    inside a section and so is not covered by the heading assertions. */
const HEADLINE = {
  en: "Small entries. Big picture.",
  pl: "Małe wpisy. Pełen obraz.",
};

/** Both languages describe encryption and reject the retired plaintext fallback. */
const AT_REST_OPENING = { en: "Its database and media are encrypted at rest.", pl: "baza i media są zaszyfrowane na urządzeniu." };
const ENCRYPTION_FALLBACK = {
  en: "The journal is not encrypted where it is stored, yet.",
  pl: "Dziennik nie jest jeszcze szyfrowany tam, gdzie jest zapisany.",
};

/** The eight screens of the Guide's tour, by the name each caption is filed
    under in the copy files. Ticket 09 makes the screenshots. */
const TOUR = {
  en: [
    "Home",
    "An entry",
    "The month",
    "One day, twice",
    "Search",
    "Six months of one scale",
    "Milestones",
    "Voice",
  ],
  pl: [
    "Ekran główny",
    "Wpis",
    "Miesiąc",
    "Jeden dzień, dwa wpisy",
    "Wyszukiwanie",
    "Pół roku jednej skali",
    "Kamienie milowe",
    "Głos",
  ],
};

/* The paths `pathFor` builds in src/lib/site.ts, written out a second time
   here for the same reason SITE_ORIGIN and JOURNAL_URL are: a test that
   imported the thing it is checking would agree with a wrong answer. Adding a
   page means adding it in both places. */
const PAGE_PATHS = { landing: "", privacy: "privacy/" };

/** Both pages of one language, as the words a visitor can read on them. */
async function readSite(page, locale) {
  const text = {};
  for (const [name, suffix] of Object.entries(PAGE_PATHS)) {
    await page.goto(`${base}/${locale}/${suffix}`);
    text[name] = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  }
  return text;
}

for (const locale of ["en", "pl"]) {
  test(`${locale}: a staged block never reaches a page`, async () => {
    const { context, page } = await visitor({});
    try {
      const text = await readSite(page, locale);
      const site = `${text.landing} ${text.privacy}`;

      const staged = Object.keys(PAGE_PATHS).flatMap((name) =>
        copyBlocks(locale, name)
          .filter((block) => !block.publishes)
          .map((block) => ({ ...block, name })),
      );
      assert.ok(
        staged.length > 0,
        "no staged blocks were found, so this proved nothing",
      );

      /* Sentence by sentence as well as whole paragraph, because a block that
         published half of itself published half of itself. The floor keeps a
         fragment too short to be distinctive from failing this on a collision
         with unrelated copy, and the count afterwards is what stops the floor
         swallowing a whole paragraph and reporting a pass. */
      for (const block of staged) {
        for (const paragraph of block.paragraphs) {
          let checked = 0;
          for (const sentence of [paragraph, ...sentences(paragraph)]) {
            if (sentence.length < 20) continue;
            checked++;
            assert.ok(
              !site.includes(sentence),
              `${block.name}: a sentence gated on "${block.marker.split(".")[0]}" is on the site: ${sentence}`,
            );
          }
          assert.ok(
            checked > 0,
            `${block.name}: nothing was long enough to check in: ${paragraph}`,
          );
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: every shipped block is on its page, word for word`, async () => {
    /* Scripting off, so this is also the check that the copy is in the file a
       visitor is served rather than something hydration puts there. */
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      const text = await readSite(page, locale);

      for (const name of Object.keys(PAGE_PATHS)) {
        const shipped = copyBlocks(locale, name).filter(
          (block) => block.publishes,
        );
        assert.ok(
          shipped.length > 0,
          `no shipped blocks in content/${locale}/${name}.md`,
        );

        for (const block of shipped) {
          for (const paragraph of block.paragraphs) {
            assert.ok(
              text[name].includes(paragraph),
              `${name}: shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`,
            );
          }
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the landing page renders every section`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);
      /* `section h2` rather than `section > h2` since ticket 17: the heading
         moved into the sticky rail, so it is no longer a direct child of its
         section. It is still the only h2 a section has, and still the words a
         reader sees at the top of one. */
      const headings = await page
        .locator("main section h2")
        .evaluateAll((found) => found.map((h) => h.textContent.trim()));
      assert.deepEqual(headings, sectionHeadings(locale));

      /* The tour lives in the Guide now, so the landing page shows each part
         of the app once. */
      assert.ok(
        !(await page.locator("main").innerText()).includes(HEADINGS[locale].tour),
        "the tour's heading is still on the landing page",
      );

      assert.equal(
        await page.locator("main h1").innerText(),
        SITE_NAME[locale],
      );
      assert.ok(
        (await page.locator("main").innerText()).includes(HEADLINE[locale]),
        "the hero headline is not on the page",
      );
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the tour pairs eight captions with local screenshots`, async () => {
    const { context, page } = await visitor({});
    try {
      /* Eight frames, all in the Guide's first chapter. Compared as a set,
         since the Guide's order is not the catalogue's own. */
      const visited = [];
      for (const [path, order] of [
        [`/${locale}/guide/`, ["home", "entry", "month", "day", "search", "scale", "voice", "milestones"]],
      ]) {
        await page.goto(`${base}${path}`);
        const screens = await page
          .locator(".frames h4")
          .evaluateAll((found) => found.map((h) => h.textContent.trim()));
        const images = await page.locator(".frames img").evaluateAll((found) =>
          found.map((img) => ({
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt"),
            loading: img.getAttribute("loading"),
            width: img.getAttribute("width"),
            height: img.getAttribute("height"),
          })),
        );
        assert.deepEqual(
          images.map((image) => image.src),
          order.map((name) => `/screens/${locale}-${name}.webp`),
          `${path} shows the wrong frames`,
        );
        visited.push({ screens, images });
      }
      assert.deepEqual(
        visited.flatMap((at) => at.screens).sort(),
        [...TOUR[locale]].sort(),
      );

      for (const image of visited.flatMap((at) => at.images)) {
        const { src } = image;
        assert.ok(image.alt?.length >= 30, `${src} has no descriptive alt text`);
        assert.equal(image.loading, "lazy");
        assert.equal(image.width, "864");
        assert.equal(image.height, "1536");
        const response = await page.request.get(`${base}${src}`);
        assert.equal(response.status(), 200, `${src} is missing`);
        assert.match(response.headers()["content-type"], /image\/webp/);
        assert.ok((await response.body()).length < 100_000, `${src} exceeds 100 KB`);
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the privacy page is its own indexable location`, async () => {
    /* Scripting off: the second page has to be reachable and readable without
       it, like the first. */
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}/${locale}/`);
      await page.getByRole("link", { name: PRIVACY_TITLE[locale] }).click();
      await page.waitForURL(`${base}/${locale}/privacy/`);

      assert.equal(await documentLanguage(page), locale);
      assert.equal(
        await page.locator("main h1").innerText(),
        PRIVACY_TITLE[locale],
      );

      const alternates = await page.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll("link[rel=alternate][hreflang]")].map(
            (link) => [
              link.getAttribute("hreflang"),
              link.getAttribute("href"),
            ],
          ),
        ),
      );
      assert.deepEqual(alternates, {
        en: `${SITE_ORIGIN}/en/privacy/`,
        pl: `${SITE_ORIGIN}/pl/privacy/`,
        "x-default": `${SITE_ORIGIN}/en/privacy/`,
      });
      assert.equal(
        await page.getAttribute("link[rel=canonical]", "href"),
        `${SITE_ORIGIN}/${locale}/privacy/`,
      );
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the privacy page tells the truth about at-rest encryption`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/privacy/`);
      const text = await page.locator("main").innerText();

      assert.ok(text.includes(AT_REST_OPENING[locale]), "missing encryption coverage");
      assert.ok(!text.includes(ENCRYPTION_FALLBACK[locale]), "retired plaintext claim is present");
      const recovery = locale === "en" ? "Lost keys and passwords" : "Utracone klucze i hasła";
      assert.ok(text.includes(recovery), "missing recovery limits");
      const retiredPin = locale === "en" ? "A PIN is a gate in the interface" : "To bramka w interfejsie";
      assert.ok(!text.includes(retiredPin), "retired PIN gate claim is present");
    } finally {
      await context.close();
    }
  });
}

// The Guide: eleven chapter routes, a footer link, and the sidebar (ticket 01)

/** The Guide's eleven chapters, in sidebar order. Written out a second time
    rather than imported from src/lib/site.ts, for the reason PAGE_PATHS above
    already is: a test that imported the thing it is checking would agree
    with a wrong answer. */
const GUIDE_CHAPTERS = [
  "getting-started",
  "home",
  "calendar",
  "stats",
  "health",
  "steps",
  "support",
  "media",
  "settings",
  "privacy",
  "contributing",
];

const ILLUSTRATED_CHAPTERS = GUIDE_CHAPTERS.filter((chapter) => chapter !== "contributing");

/** `/{locale}/guide/` itself is Getting started, the same way `/{locale}/` is
    the landing page - no separate index page in front of the first chapter. */
const guidePath = (locale, chapter) =>
  chapter === "getting-started"
    ? `/${locale}/guide/`
    : `/${locale}/guide/${chapter}/`;

/** Every chapter's title, as its own page renders it - the h1 and the
    sidebar link text both read this. Chapter content is placeholder in both
    languages until tickets 02-08 write it; the title is not. */
const GUIDE_TITLES = {
  en: {
    "getting-started": "Getting started",
    home: "Today",
    calendar: "Journal",
    stats: "Look back",
    health: "Health and body",
    steps: "Steps",
    support: "Support",
    media: "Media",
    settings: "Settings",
    privacy: "Privacy",
    contributing: "Contributing",
  },
  pl: {
    "getting-started": "Na początek",
    home: "Dzisiaj",
    calendar: "Dziennik",
    stats: "Statystyki",
    health: "Zdrowie i ciało",
    steps: "Kroki",
    support: "Wsparcie",
    media: "Media",
    settings: "Ustawienia",
    privacy: "Prywatność",
    contributing: "Współtworzenie",
  },
};

/** The footer bar's link into the Guide, and the sidebar's own accessible
    name, in each language. */
const GUIDE_FOOTER_LINK = { en: "Guide", pl: "Przewodnik" };
const GUIDE_SIDEBAR_LABEL = { en: "Chapters", pl: "Rozdziały" };

for (const locale of ["en", "pl"]) {
  for (const chapter of GUIDE_CHAPTERS) {
    test(`${locale} guide/${chapter}: renders with its own canonical link and hreflang alternates`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        assert.equal(await documentLanguage(page), locale);
        assert.equal(
          await page.locator("main h1").innerText(),
          GUIDE_TITLES[locale][chapter],
        );

        const alternates = await page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll("link[rel=alternate][hreflang]")].map(
              (link) => [link.getAttribute("hreflang"), link.getAttribute("href")],
            ),
          ),
        );
        assert.deepEqual(alternates, {
          en: `${SITE_ORIGIN}${guidePath("en", chapter)}`,
          pl: `${SITE_ORIGIN}${guidePath("pl", chapter)}`,
          "x-default": `${SITE_ORIGIN}${guidePath("en", chapter)}`,
        });
        assert.equal(
          await page.getAttribute("link[rel=canonical]", "href"),
          `${SITE_ORIGIN}${guidePath(locale, chapter)}`,
        );
      } finally {
        await context.close();
      }
    });
  }

  for (const chapter of ILLUSTRATED_CHAPTERS) {
    test(`${locale} guide/${chapter}: shows local phone screenshots with useful alt text`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        /* The chapter's own shots. Getting started also carries the tour's
           frames, which the tour test checks. */
        const images = page.locator("main article .chapter-shots img");
        assert.ok(await images.count() >= 1, `${chapter} has no screenshot`);
        if (["getting-started", "calendar", "health", "support", "privacy"].includes(chapter)) {
          assert.ok(await images.count() >= 2, `${chapter} needs both screen states`);
        }
        if (chapter === "privacy") {
          const sources = await images.evaluateAll((items) => items.map((item) => item.getAttribute("src")));
          assert.ok(sources.some((src) => src?.endsWith("privacy-controls.webp")));
          assert.ok(sources.some((src) => src?.endsWith("privacy-export.webp")));
        }
        for (const image of await images.all()) {
          const src = await image.getAttribute("src");
          const alt = await image.getAttribute("alt");
          assert.ok(src?.startsWith(`/guide/${locale}-`), `${chapter} uses a screenshot from the wrong locale`);
          assert.ok(alt?.length >= 30, `${chapter} has no descriptive alt text`);
          assert.equal(await image.getAttribute("width"), "390");
          assert.equal(await image.getAttribute("height"), "844");
          const response = await page.request.get(`${base}${src}`);
          assert.equal(response.status(), 200, `${src} is missing`);
          assert.match(response.headers()["content-type"], /image\/webp/);
          assert.ok((await response.body()).length < 100_000, `${src} exceeds 100 KB`);
        }
      } finally {
        await context.close();
      }
    });
  }

  test(`${locale}: phone screenshots have cropped corners and live flag borders`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${base}${guidePath(locale, "home")}`);
      const frame = await page.locator(".chapter-shots figure").first().evaluate((figure) => {
        const image = figure.querySelector("img");
        const box = figure.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        const style = getComputedStyle(figure);
        return {
          width: box.width,
          height: box.height,
          imageLeft: imageBox.left,
          frameLeft: box.left,
          borderWidth: style.borderTopWidth,
          borderColor: style.borderTopColor,
          radius: style.borderTopLeftRadius,
          overflow: style.overflowX,
        };
      });
      assert.ok(frame.height > frame.width * 2, "the screenshot lost its phone shape");
      assert.equal(frame.borderWidth, "4px");
      assert.equal(frame.borderColor, "rgb(91, 206, 250)");
      assert.equal(frame.radius, "26px");
      assert.equal(frame.overflow, "clip");
      assert.ok(frame.imageLeft < frame.frameLeft, "the fixture's square corners were not cropped");
    } finally {
      await context.close();
    }
  });

  test(`${locale}: chapter links crossfade and finish on the selected chapter`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${base}${guidePath(locale, "home")}`);
      await page.evaluate(() => {
        const start = document.startViewTransition?.bind(document);
        window.guideTransitionStarts = 0;
        if (start) document.startViewTransition = (...args) => {
          window.guideTransitionStarts++;
          return start(...args);
        };
      });
      await page.locator(".mobile-selector summary").click();
      await page.locator(`.mobile-selector a[href='${guidePath(locale, "calendar")}']`).click();
      await page.waitForFunction((title) => document.querySelector("h1")?.textContent === title, GUIDE_TITLES[locale].calendar);
      assert.equal(new URL(page.url()).pathname, guidePath(locale, "calendar"));
      assert.equal(await page.evaluate(() => window.guideTransitionStarts), 1);
      assert.equal(
        await page.evaluate(() => getComputedStyle(document.documentElement, "::view-transition-new(root)").animationDuration),
        "0.12s",
      );
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the footer bar carries the Guide link on every kind of page`, async () => {
    const { context, page } = await visitor({});
    try {
      for (const path of [
        `/${locale}/`,
        `/${locale}/privacy/`,
        guidePath(locale, "getting-started"),
        guidePath(locale, "health"),
      ]) {
        await page.goto(`${base}${path}`);
        const guideLink = page.getByRole("link", {
          name: GUIDE_FOOTER_LINK[locale],
          exact: true,
        });
        assert.equal(
          await guideLink.count(),
          1,
          `${path} does not carry exactly one Guide link`,
        );
        assert.equal(
          await guideLink.getAttribute("href"),
          guidePath(locale, "getting-started"),
          `${path}'s Guide link does not point at the guide root`,
        );
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the guide sidebar lists all eleven chapters and marks exactly the current one`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "stats")}`);
      const sidebar = page.getByRole("navigation", {
        name: GUIDE_SIDEBAR_LABEL[locale],
      });
      const links = sidebar.getByRole("link");

      assert.equal(await links.count(), GUIDE_CHAPTERS.length);
      const titles = await links.evaluateAll((found) =>
        found.map((a) => a.textContent.trim()),
      );
      assert.deepEqual(
        [...titles].sort(),
        GUIDE_CHAPTERS.map((chapter) => GUIDE_TITLES[locale][chapter]).sort(),
      );

      const current = sidebar.locator('[aria-current="page"]');
      assert.equal(
        await current.count(),
        1,
        "the sidebar marked more or fewer than one chapter current",
      );
      assert.equal(
        (await current.innerText()).trim(),
        GUIDE_TITLES[locale].stats,
        "the sidebar's current chapter is not the one being viewed",
      );
    } finally {
      await context.close();
    }
  });

  test(`${locale}: the mobile chapter menu works without scripting at phone width and 200% zoom`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${base}${guidePath(locale, "stats")}`);
      const selector = page.locator(".mobile-selector");
      const summary = selector.locator("summary");
      assert.equal(await summary.isVisible(), true);
      assert.ok((await summary.boundingBox()).height >= 44);
      assert.equal(await selector.getAttribute("open"), null);

      await summary.click();
      const links = selector.getByRole("link");
      assert.equal(await links.count(), GUIDE_CHAPTERS.length);
      assert.equal(await selector.locator('[aria-current="page"]').innerText(), GUIDE_TITLES[locale].stats);
      for (const link of await links.all()) {
        assert.ok((await link.boundingBox()).height >= 44);
      }
      assert.equal(await sidewaysOverflow(page), 0);

      await page.setViewportSize({ width: 195, height: 422 });
      assert.equal(await sidewaysOverflow(page), 0);
      assert.ok((await summary.boundingBox()).height >= 44);
    } finally {
      await context.close();
    }
  });
}

/** Setup's nine steps, in the order the Journal's SCREENS.md gives them
    ("First run"), as the Getting started chapter names each one: the bold
    lead of its own paragraph, and the only bold text in the chapter. */
const SETUP_STEPS = {
  en: ["Welcome", "Name", "Flag", "Scales", "Features", "Lock", "Permissions", "Disguise", "Done"],
  pl: ["Powitanie", "Imię", "Flaga", "Skale", "Funkcje", "Blokada", "Uprawnienia", "Kamuflaż", "Gotowe"],
};

for (const locale of ["en", "pl"]) {
  test(`${locale} guide/getting-started: names setup's nine steps in order`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "getting-started")}`);
      const leads = await page
        .locator("main article strong")
        .evaluateAll((found) => found.map((s) => s.textContent.trim().replace(/\.$/, "")));
      assert.deepEqual(leads, SETUP_STEPS[locale]);
    } finally {
      await context.close();
    }
  });

  test(`${locale} guide/getting-started: every shipped block is on the page, word for word`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "getting-started")}`);
      const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      const shipped = copyBlocks(locale, "guide-getting-started").filter(
        (block) => block.publishes,
      );
      assert.ok(shipped.length > 0, "no shipped blocks, so this proved nothing");
      for (const block of shipped) {
        for (const paragraph of block.paragraphs) {
          assert.ok(
            text.includes(paragraph),
            `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`,
          );
        }
      }
    } finally {
      await context.close();
    }
  });
}

/** What each of the app's first three tabs holds, as the Journal's SCREENS.md
    gives it ("The four doors" and the Today, Journal and Look back door
    entries), in the words each chapter uses for it. The app renamed Home,
    Calendar and Stats to Today, Journal and Look back; the routes kept their
    old slugs. Look back's list is its reading grid in the app's own order,
    then the two resurfacing tiles and the tally. */
const TAB_TOUR = {
  en: {
    home: [
      "Live tiles", "Coming up", "Notices", "How is today?", "Pinned", "Getting started",
      "Arrange these rows", "quick add",
    ],
    calendar: [
      "heat map", "recent entries", "search", "Starred", "body region", "note", "star",
      "mode", "body map",
    ],
    stats: [
      "timeline", "Day by day", "Two scales at once", "What you write about",
      "Tags, and how a scale moved", "Body map", "Compare", "What it cost",
      "Wrapped", "On this day",
    ],
  },
  pl: {
    home: [
      "Kafelki", "Nadchodzące", "Komunikaty", "Jak się czujesz?", "Przypięte", "Na początek",
      "Ułóż tę listę", "szybki zapis",
    ],
    calendar: [
      "mapy cieplnej", "ostatnie wpisy", "wyszukiwanie", "Ulubione", "obszar ciała",
      "notatka", "Gwiazdka", "tryb", "mapie ciała",
    ],
    stats: [
      "osi czasu", "Dzień po dniu", "Dwie skale naraz", "O czym piszesz",
      "Tagi a zmiany na skali", "Mapa ciała", "Porównanie okresów",
      "Ile to kosztowało", "Wrapped", "Wspomnienia",
    ],
  },
};

for (const locale of ["en", "pl"]) {
  for (const chapter of ["home", "calendar", "stats"]) {
    test(`${locale} guide/${chapter}: names everything its tab holds`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        const text = (await page.locator("main article").innerText()).replace(/\s+/g, " ");
        for (const term of TAB_TOUR[locale][chapter]) {
          assert.ok(text.includes(term), `the chapter does not name ${term}`);
        }
      } finally {
        await context.close();
      }
    });

    test(`${locale} guide/${chapter}: every shipped block is on the page, word for word`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
        const shipped = copyBlocks(locale, `guide-${chapter}`).filter((block) => block.publishes);
        assert.ok(shipped.length > 0, "no shipped blocks, so this proved nothing");
        for (const block of shipped) {
          for (const paragraph of block.paragraphs) {
            assert.ok(
              text.includes(paragraph),
              `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`,
            );
          }
        }
      } finally {
        await context.close();
      }
    });
  }
}

/** What each of the Transition tab's five groups holds, in four chapters (Health
    and Body share one), as the Journal's
    SCREENS.md gives it ("The Transition door's four groups" and the Health,
    Steps, Support and Media tables, plus what /care and /care/changes host),
    in the words each chapter uses for it. Steps also carries CONTEXT.md's
    roadmap vocabulary: roadmap goals, the Polish legal steps, the institutions
    list and "not my path" for a goal nobody is taking. */
const GROUP_TOUR = {
  en: {
    health: [
      "Meds", "Regimen", "Dose log", "Lab results", "Medication stock",
      "Cycle", "Cycle tracking", "Surgery journey", "Dilation", "Appointments", "What to raise",
      "In the room", "Behind you", "Waiting lists", "Who you see", "clinician visit summary",
      "Progress photos", "Changes you've noticed", "Side effects",
      "Hair removal", "Wear log",
    ],
    steps: [
      "Transition steps", "Social and presentation", "Polish legal steps",
      "Name and document changes", "not my path", "milestone", "Eras", "tryout", "Voice", "benchmark",
    ],
    support: [
      "Time-capsule letters", "Safe space", "box breathing", "Good moments", "Things that help",
      "Support and resources",
    ],
    media: ["Photos", "progress photos", "Starred", "collage", "timelapse", "preview", "Documents", "PDFs"],
  },
  pl: {
    health: [
      "Leki", "Kuracja", "Dawki", "Wyniki badań", "Zapas leków",
      "Cykl", "Śledzenia cyklu", "Operacje", "Rozszerzanie", "Wizyty", "Co poruszyć",
      "Na wizycie", "Za tobą", "Kolejkach", "Do kogo chodzisz", "Zestawienie dla lekarza",
      "Zdjęcia postępów", "Zauważone zmiany", "skutki uboczne",
      "Depilacja", "Czas noszenia",
    ],
    steps: [
      "Kroki tranzycji", "Społeczne i prezentacyjne", "Kroki prawne w Polsce",
      "Zmiana danych w instytucjach", "nie moja droga", "Kamień milowy", "Ery", "Próba", "Głos", "Próbka",
    ],
    support: [
      "Listy w kapsule czasu", "Bezpieczna przestrzeń", "oddechu pudełkowego", "Dobre chwile",
      "Co pomaga", "Wsparcie i kontakty",
    ],
    media: ["Zdjęcia", "zdjęć postępów", "Ulubione", "kolaż", "film poklatkowy", "podgląd", "Dokumenty", "PDF"],
  },
};

for (const locale of ["en", "pl"]) {
  for (const chapter of ["health", "steps", "support", "media"]) {
    test(`${locale} guide/${chapter}: names everything its group holds`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        const text = (await page.locator("main article").innerText()).replace(/\s+/g, " ");
        for (const term of GROUP_TOUR[locale][chapter]) {
          assert.ok(text.includes(term), `the chapter does not name ${term}`);
        }
      } finally {
        await context.close();
      }
    });

    test(`${locale} guide/${chapter}: every shipped block is on the page, word for word`, async () => {
      const { context, page } = await visitor({ javaScriptEnabled: false });
      try {
        await page.goto(`${base}${guidePath(locale, chapter)}`);
        const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
        const shipped = copyBlocks(locale, `guide-${chapter}`).filter((block) => block.publishes);
        assert.ok(shipped.length > 0, "no shipped blocks, so this proved nothing");
        for (const block of shipped) {
          for (const paragraph of block.paragraphs) {
            assert.ok(
              text.includes(paragraph),
              `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`,
            );
          }
        }
      } finally {
        await context.close();
      }
    });
  }
}

const SETTINGS_SECTIONS = {
  en: ["Appearance", "Tracking", "Reminders & prompts", "Your lists", "Privacy & data"],
  pl: ["Wygląd", "Śledzenie", "Przypomnienia i podpowiedzi", "Twoje listy", "Prywatność i dane"],
};

const PRIVACY_CLAIMS = {
  en: [
    "browser profile",
    "four-digit PIN",
    "25 characters",
    "ask for internet access",
    "no network connections",
    ".ttbackup",
    "Scheduled backups",
    "calendar files",
    "private vulnerability reporting",
  ],
  pl: [
    "profil przeglądarki",
    "czterocyfrowym PIN-em",
    "Ma 25 znaków",
    "dostęp do internetu",
    "połączeń sieciowych",
    ".ttbackup",
    "Zaplanowane kopie",
    "pliki kalendarza",
    "prywatny formularz podatności",
  ],
};

const PRIVACY_GUIDE_LINK = {
  en: "Read the Privacy chapter in the Guide.",
  pl: "Szczegóły znajdziesz w rozdziale Prywatność Przewodnika.",
};

for (const locale of ["en", "pl"]) {
  test(`${locale} guide/settings: names every Settings section and renders shipped copy`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "settings")}`);
      const headings = await page.locator("main article h2").allInnerTexts();
      for (const section of SETTINGS_SECTIONS[locale]) {
        assert.ok(headings.includes(section), `the chapter does not name ${section}`);
      }

      const text = (await page.locator("main article").innerText()).replace(/\s+/g, " ");
      const shipped = copyBlocks(locale, "guide-settings").filter((block) => block.publishes);
      assert.ok(shipped.length > 0, "no shipped blocks, so this proved nothing");
      for (const block of shipped) {
        for (const paragraph of block.paragraphs) {
          assert.ok(text.includes(paragraph), `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`);
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale} guide/privacy: covers the policy's encryption, storage and export claims`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "privacy")}`);
      const article = page.locator("main article");
      const text = (await article.innerText()).replace(/\s+/g, " ");
      const headings = await article.locator("h2").allInnerTexts();
      assert.deepEqual(headings, {
        en: ["Where the journal lives", "Encryption and access", "What other people can see", "Android and network access", "Backups and exports", "Deleting everything", "Security reports"],
        pl: ["Gdzie jest dziennik", "Szyfrowanie i dostęp", "Co widzą inni", "Android i połączenie z siecią", "Kopie zapasowe i eksporty", "Usuwanie wszystkiego", "Zgłoszenia bezpieczeństwa"],
      }[locale]);
      for (const claim of PRIVACY_CLAIMS[locale]) {
        assert.ok(text.includes(claim), `the chapter does not cover the source claim: ${claim}`);
      }

      const shipped = copyBlocks(locale, "guide-privacy").filter((block) => block.publishes);
      assert.ok(shipped.length > 0, "no shipped blocks, so this proved nothing");
      for (const block of shipped) {
        for (const paragraph of block.paragraphs) {
          assert.ok(text.includes(paragraph), `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`);
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`${locale} privacy page links to its Privacy chapter exactly once`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}/${locale}/privacy/`);
      const link = page.getByRole("link", { name: PRIVACY_GUIDE_LINK[locale], exact: true });
      assert.equal(await link.count(), 1);
      const href = await link.getAttribute("href");
      assert.equal(new URL(href, page.url()).pathname, `/${locale}/guide/privacy/`);
      await link.click();
      await page.waitForURL(`${base}/${locale}/guide/privacy/`);
      assert.equal(await page.locator("main h1").innerText(), GUIDE_TITLES[locale].privacy);
    } finally {
      await context.close();
    }
  });

  test(`${locale} guide/contributing: four on-ramps and Polish pack only`, async () => {
    const { context, page } = await visitor({ javaScriptEnabled: false });
    try {
      await page.goto(`${base}${guidePath(locale, "contributing")}`);
      const article = page.locator("main article");
      assert.deepEqual(await article.locator("h2").allInnerTexts(), {
        en: ["Reporting a problem", "Code", "Country packs", "Translations"],
        pl: ["Zgłaszanie problemów", "Kod", "Kroki prawne w twoim kraju", "Tłumaczenia"],
      }[locale]);
      const text = (await article.innerText()).replace(/\s+/g, " ");
      assert.ok(text.includes(locale === "en" ? "Only the Polish pack ships today." : "Na razie dostępny jest tylko zestaw polski."));
      const packsLink = article.getByRole("link", { name: locale === "en" ? "Open the packs page" : "Otwórz edytor zestawów" });
      assert.equal(await packsLink.getAttribute("href"), `/${locale}/packs/`);
      const shipped = copyBlocks(locale, "guide-contributing").filter((block) => block.publishes);
      assert.equal(shipped.length, 4);
      for (const block of shipped) {
        for (const paragraph of block.paragraphs) {
          assert.ok(text.includes(paragraph), `shipped copy is missing or reworded: ${paragraph.slice(0, 70)}`);
        }
      }
    } finally {
      await context.close();
    }
  });
}

test("switching language on the privacy page stays on the privacy page", async () => {
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    await page.goto(`${base}/en/privacy/`);
    await page.getByRole("link", { name: "Polski" }).click();
    await page.waitForURL(`${base}/pl/privacy/`);
    assert.equal(await documentLanguage(page), "pl");
    assert.equal(await page.locator("main h1").innerText(), PRIVACY_TITLE.pl);

    // And back out to the landing page in the language the reader is now in.
    await page.getByRole("link", { name: "engender", exact: true }).click();
    await page.waitForURL(`${base}/pl/`);
  } finally {
    await context.close();
  }
});

// The head: a search result, a history entry, a link preview (ticket 07)

/* Every URL the site serves as a page, including the language gateway, which
   is a page for exactly this purpose: it is what a preview is built from when
   somebody pastes the origin. Written out rather than derived, like the paths
   above, so that a page arriving without metadata fails here by name. */
const HEAD_PAGES = ["/", "/en/", "/pl/", "/en/privacy/", "/pl/privacy/"];

/** The title of each page, character for character. These are short on
    purpose and ticket 07 settled that they stay short: a title is the one
    piece of metadata a reader did not ask for, since it lands in their
    history, their tabs, their bookmarks and the first line of any preview.
    So it carries the product's name, on the other pages after that page's
    own heading, and nothing about what kind of app this is. */
const TITLES = {
  "/": SITE_NAME.en,
  "/en/": SITE_NAME.en,
  "/pl/": SITE_NAME.pl,
  /* Every page but the landing ends in the product's name (search and AI
     discovery ticket 01), so a result reads as this site's. */
  "/en/privacy/": `${PRIVACY_TITLE.en} · ${SITE_NAME.en}`,
  "/pl/privacy/": `${PRIVACY_TITLE.pl} · ${SITE_NAME.pl}`,
};

/** The description of each page, character for character. This is where the
    words a person searches with live, because a description is shown in a
    search result and in a preview a sender chose to send, and never in a
    history entry. The gateway carries the English landing page's, which is
    the page a visitor asking for neither language is about to be sent to. */
const DESCRIPTIONS = {
  "/en/":
    "engender is a transition journal that helps you understand your gender by giving time and context to your feelings.",
  "/pl/":
    "engender to dziennik tranzycji, który pomaga ci zrozumieć swój gender, nadając uczuciom czas i kontekst. Zapisany dziennik i media są zaszyfrowane.",
  "/en/privacy/":
    "How engender encrypts your journal, how access and recovery keys work, what exports reveal, and what the web host sees.",
  "/pl/privacy/":
    "Jak engender szyfruje dziennik, czym go otworzysz i do czego służy klucz odzyskiwania. Co ujawniają eksporty i co widzi serwer WWW.",
};
DESCRIPTIONS["/"] = DESCRIPTIONS["/en/"];

/** What a title may not say, in either language. Spec story 37: reading about
    this product should not announce itself in a browser history. The name is
    the name and the URL says it too, so the claim is not that a title hides
    anything; it is that a title adds nothing the name already gives away. The
    words below are what an SEO pass would put in a title and what this site
    puts in a description instead. */
const NOT_IN_A_TITLE = [
  /* "trans" covers "transition" as well, and "tranzycj" is here because the
     Polish word does not start with it. */
  "trans",
  "tranzycj",
  "journal",
  "dziennik",
  "mood",
  "nastrój",
  "hrt",
  "hormon",
  "queer",
  "lgbt",
];

/** The social card, as src/lib/site.ts declares it: the Play Store feature
    graphic, one per language. Written out a second time for the reason
    SITE_ORIGIN is: a test that imported the declaration would agree with a
    wrong one. The picture is local, and the size is asserted against the
    file rather than taken from the tags. */
const SOCIAL_CARD = {
  path: (locale) => `/social-card-${locale}.png`,
  width: 1024,
  height: 500,
};

/** Keys and values structured data on this site may never contain, whatever
    the schema vocabulary offers. There is no rating, no offer, no price, no
    review and no count of anything, so a machine-readable listing that
    carried one would be an invention in the format most likely to be
    believed. `author` and `publisher` are here too: the site names nobody,
    which is its own decision about its author and not an oversight. */
const NOT_IN_STRUCTURED_DATA = [
  "rating",
  "review",
  "reviews",
  "offer",
  "offers",
  "price",
  "aggregate",
  "author",
  "publisher",
  "testimonial",
  "interaction",
  "download",
  "install",
];

/** Every meta tag on a page, keyed by whichever of `property` and `name` it
    used, so that og: tags and the plain description read the same way. */
const metaTags = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll("meta[name], meta[property]")].map(
        (tag) => [
          tag.getAttribute("property") ?? tag.getAttribute("name"),
          tag.getAttribute("content"),
        ],
      ),
    ),
  );

test("every page has its own title and description, in the file as served", async () => {
  /* Scripting off throughout this section: a search engine reading the file
     and a chat client building a preview do not run scripts, and the gateway
     would otherwise redirect out from under the assertions. */
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    for (const path of HEAD_PAGES) {
      await page.goto(base + path);
      assert.equal(await page.title(), TITLES[path], `${path}: wrong title`);

      const description = (await metaTags(page)).description;
      assert.equal(
        description,
        DESCRIPTIONS[path],
        `${path}: wrong description`,
      );
      /* Alicja supplied the 168-character Polish landing description verbatim.
         Keep the usual editorial limit for the other pages. */
      const descriptionLimit = path === "/pl/" ? 168 : 160;
      assert.ok(
        description.length <= descriptionLimit,
        `${path}: expected at most ${descriptionLimit} description characters, got ${description.length}`,
      );
    }
  } finally {
    await context.close();
  }
});

test("no title says what kind of app this is", async () => {
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    for (const path of HEAD_PAGES) {
      await page.goto(base + path);
      /* The product's name is allowed to be the product's name. What the
         test looks at is everything else in the title. */
      const beyondTheName = (await page.title())
        .replaceAll("engender", "")
        .toLowerCase();
      for (const word of NOT_IN_A_TITLE) {
        assert.ok(
          !beyondTheName.includes(word),
          `${path}: the title says "${word}", which a browser history then says for the reader`,
        );
      }
    }
  } finally {
    await context.close();
  }
});

test("a shared link previews as this app, from a picture on this origin", async () => {
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    for (const path of HEAD_PAGES) {
      await page.goto(base + path);
      const tags = await metaTags(page);
      const locale = path.startsWith("/pl/") ? "pl" : "en";

      assert.deepEqual(
        {
          type: tags["og:type"],
          siteName: tags["og:site_name"],
          title: tags["og:title"],
          description: tags["og:description"],
          url: tags["og:url"],
          locale: tags["og:locale"],
          alternate: tags["og:locale:alternate"],
          image: tags["og:image"],
          width: tags["og:image:width"],
          height: tags["og:image:height"],
          card: tags["twitter:card"],
        },
        {
          type: "website",
          siteName: SITE_NAME[locale],
          /* og:site_name already names the product, so the card's title is
             the page's own, without the name the tab title adds. */
          title: TITLES[path].replace(` · ${SITE_NAME[locale]}`, ""),
          description: DESCRIPTIONS[path],
          url: SITE_ORIGIN + path,
          locale: locale === "pl" ? "pl_PL" : "en_GB",
          alternate: locale === "pl" ? "en_GB" : "pl_PL",
          image: SITE_ORIGIN + SOCIAL_CARD.path(locale),
          width: String(SOCIAL_CARD.width),
          height: String(SOCIAL_CARD.height),
          card: "summary_large_image",
        },
        `${path}: the preview a link builds is wrong`,
      );

      /* The alt text is the picture's, in the reader's language, and the
         picture is on this origin. A card image from anywhere else would be
         the site's first third-party resource. */
      assert.ok(
        tags["og:image:alt"]?.includes(SITE_NAME[locale]),
        `${path}: the card's alt text does not name the app as this language knows it`,
      );
      assert.ok(
        tags["og:image"].startsWith(SITE_ORIGIN + "/"),
        `${path}: the card image is not served from this origin`,
      );
    }
  } finally {
    await context.close();
  }
});

test("the social card is a real picture of the size its tags claim", async () => {
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    for (const locale of ["en", "pl"]) {
      const url = base + SOCIAL_CARD.path(locale);
      const response = await page.request.get(url);
      assert.equal(response.status(), 200, `${locale}: the social card is not in the build`);
      assert.equal(response.headers()["content-type"], "image/png");

      /* Decoded rather than measured from the file: og:image:width and
         og:image:height are what a preview lays the card out with, and a
         picture that is not that size is laid out wrong. */
      const decoded = await page.evaluate(
        (src) =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () =>
              resolve({ width: image.naturalWidth, height: image.naturalHeight });
            image.onerror = () =>
              reject(new Error("the social card did not decode as an image"));
            image.src = src;
          }),
        url,
      );
      assert.deepEqual(decoded, {
        width: SOCIAL_CARD.width,
        height: SOCIAL_CARD.height,
      }, `${locale}: the card is not the size its tags claim`);
    }
  } finally {
    await context.close();
  }
});

// Markdown copies and llms.txt (search and AI discovery ticket 01)

test("every page has a markdown copy that says what the page says, and llms.txt lists them", async () => {
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    const llms = await fetchText("/llms.txt");
    assert.equal(llms.status, 200, "no llms.txt");
    assert.ok(llms.body.startsWith(`# ${SITE_NAME.en}\n`), "llms.txt does not open with the name");

    for (const path of UNLISTED) {
      assert.equal((await fetchText(`${path}index.md`)).status, 404, `${path} is unlisted but has a markdown copy`);
      assert.ok(!llms.body.includes(path), `llms.txt lists the unlisted ${path}`);
    }
    const pages = (await builtPagePaths()).filter((path) => path !== "/" && !UNLISTED.includes(path));
    for (const path of pages) {
      await page.goto(base + path);
      const heading = (await page.locator("h1").first().textContent()).trim();
      const linked = await page
        .locator('link[rel="alternate"][type="text/markdown"]')
        .getAttribute("href");
      assert.equal(linked, `${SITE_ORIGIN}${path}index.md`, `${path}: wrong markdown link`);

      const response = await fetch(`${base}${path}index.md`);
      assert.equal(response.status, 200, `${path}: no markdown copy`);
      assert.match(response.headers.get("content-type"), /^text\/markdown; charset=utf-8/);
      const md = await response.text();
      assert.ok(md.startsWith(`# ${heading}\n`), `${path}: the copy does not open with the page's heading`);
      /* The motif and the chrome stay out: no markup, and no ring of the sun. */
      assert.ok(!/<[a-z]/i.test(md), `${path}: markup leaked into the copy`);
      /* Every paragraph the page shows in its article is in the copy. */
      const paragraphs = await page
        .locator("main article p, main section p")
        .evaluateAll((found) => found.map((p) => p.textContent.replace(/\s+/g, " ").trim()).filter(Boolean));
      const plain = md.replace(/\*\*|`|\*/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
      for (const paragraph of paragraphs) {
        assert.ok(plain.includes(paragraph), `${path}: the copy lost "${paragraph.slice(0, 60)}"`);
      }
      assert.ok(llms.body.includes(`(${SITE_ORIGIN}${path}index.md)`), `llms.txt does not list ${path}`);
    }
  } finally {
    await context.close();
  }
});

const WEBSITE_NODE = {
  "@type": "WebSite",
  name: SITE_NAME.en,
  url: `${SITE_ORIGIN}/`,
  inLanguage: ["en", "pl"],
};

/* Belt as well as braces, and the braces are the exact comparisons: a
   property added anywhere in a block, at any depth, is read against the list
   of what this site may not say about itself. */
function assertNothingInvented(data, where) {
  /* Words, not substrings: `operatingSystem` is not a rating, while
     `aggregateRating` splits into one. */
  const words = new Set(
    JSON.stringify(data)
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .split(/[^a-z]+/),
  );
  for (const word of NOT_IN_STRUCTURED_DATA) {
    assert.ok(!words.has(word), `${where}: the structured data mentions "${word}"`);
  }
}

test("structured data describes the app, and claims nothing the page does not", async () => {
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    for (const locale of ["en", "pl"]) {
      await page.goto(`${base}/${locale}/`);
      const blocks = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((found) => found.map((script) => script.textContent));
      assert.equal(
        blocks.length,
        1,
        `/${locale}/: expected exactly one JSON-LD block`,
      );

      /* The questions as the page shows them, so the FAQPage node is held to
         the visible section rather than to the catalogue it was built from. */
      const questions = await page
        .locator(".questions-section .question")
        .evaluateAll((items) =>
          items.map((item) => [item.querySelector("h3").textContent, item.querySelector("p").textContent]),
        );
      assert.equal(questions.length, 6, `/${locale}/: expected six questions on the page`);

      const data = JSON.parse(blocks[0]);
      /* Exhaustive on purpose: the assertion is as much about what is absent
         as about what is here, and a property added without a sentence on the
         page behind it fails this rather than passing a subset check. */
      assert.deepEqual(data, {
        "@context": "https://schema.org",
        "@graph": [
          WEBSITE_NODE,
          {
            "@type": "WebApplication",
            name: SITE_NAME[locale],
            url: JOURNAL_URL,
            description: DESCRIPTIONS[`/${locale}/`],
            inLanguage: ["en", "pl"],
            operatingSystem: "Web browser, Android",
            isAccessibleForFree: true,
            license: "https://www.gnu.org/licenses/gpl-3.0.html",
            sameAs: [SOURCE_URL],
          },
          {
            "@type": "FAQPage",
            mainEntity: questions.map(([question, answer]) => ({
              "@type": "Question",
              name: question,
              acceptedAnswer: { "@type": "Answer", text: answer },
            })),
          },
        ],
      });
      assertNothingInvented(data, `/${locale}/`);
    }

    /* The gateway is the home page a search engine reads the site's name
       from, so it names the site and nothing else. */
    await page.goto(`${base}/`);
    const gateway = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((found) => found.map((script) => JSON.parse(script.textContent)));
    assert.deepEqual(gateway, [
      { "@context": "https://schema.org", "@graph": [WEBSITE_NODE] },
    ]);
    assertNothingInvented(gateway, "/");

    /* The privacy page says what the app does not do, which is no listing. */
    for (const path of ["/en/privacy/", "/pl/privacy/"]) {
      await page.goto(base + path);
      assert.equal(
        await page.locator('script[type="application/ld+json"]').count(),
        0,
        `${path}: this page describes no application, so it should carry no listing for one`,
      );
    }
  } finally {
    await context.close();
  }
});

// What a word is actually painted on (ticket 17, kept and re-aimed by ticket 03)

/* This was written for the aurora: a page-wide drifting layer meant a
   paragraph sat on --page plus whatever had wandered behind it, and a test
   that read the palette could not see that. Ticket 03 deleted the aurora and
   with it the scrim that held text legible over it, so the token ratios above
   are the whole story again for most of the page.

   The pass stays, and it is doing more work than before rather than less. The
   redesign puts running text on two full-bleed ink fields and on the app's
   card surfaces, which means the answer to "what is behind this word" is now a
   question about composition rather than about one page colour: a paragraph
   that drifts out of its field, a heading that lands on a raw flag stripe, or
   a knocked-out warning that loses its block would all read perfectly in the
   tokens and fail on the page.

   Every string is painted transparent, the viewport is photographed, and the
   pixels where the text was are measured against the colour that text is
   really painted in. What comes back is the actual background behind every
   word: page, card surface, ink field and all.

   The decode happens on about:blank rather than on the site, because the
   screenshot arrives as a data: URL and this site's own policy is
   img-src 'self'. That is the policy working, not a problem with it. */

/** The elements a reader reads. Asked for by tag rather than by role, because
    the question is the same for a heading and for a list item - what colour is
    behind this ink - and it has to be asked of every string on the page rather
    than of the named ones. */
const TEXT_PROBE =
  "main h2, main h3, main p, main li, main a, main strong, main span";

/** WCAG's bar for the size the text actually is: 3:1 once it is large, 4.5:1
    otherwise. Large is 24px at any weight, or 18.66px once bold. */
const contrastFloor = ({ px, bold }) =>
  px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5;

/** Waits for the page to be laid out and painted again. Two frames rather
    than one: the first lets a style change take effect, the second lets the
    compositor hand back something stable to measure or photograph. */
const nextFrame = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

/** A page on about:blank whose only job is to decode screenshots and read
    pixels out of them. */
async function pixelDecoder() {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("about:blank");
  return { page, close: () => context.close() };
}

/** Walks a page from top to bottom a screen at a time and reports every text
    element whose contrast against its own background falls under the bar. */
async function backgroundFailures(page, decoder) {
  /* Held on one flag: a change in the middle of a measurement draws the
     splash's words a second time, after this has taken the ink off. */
  const pause = page.locator(".cycle-button");
  await page.waitForLoadState("networkidle");
  if ((await pause.getAttribute("aria-label")) === "Pause the flags") await pause.click();
  await page.waitForFunction(() => !document.querySelector(".splash-next"));

  /* The splash entrance runs for 0.7s behind a delay of up to 0.44s, and it
     animates opacity. Measuring through it reads a half-faded control against
     the page and calls that a contrast failure, which photographs the page
     arriving rather than the page.

     Only the clock-driven animations are waited on. A scroll-driven one is
     finished when the reader has scrolled past it and not before, so awaiting
     those hangs until the timeout: they are excluded by their timeline rather
     than by their duration. They need no wait anyway, because at a fixed
     scroll position they resolve to the same frame every time. */
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const onClock = document
          .getAnimations()
          .filter((animation) => animation.timeline === document.timeline)
          .filter(
            (animation) =>
              animation.effect?.getTiming().iterations !== Infinity,
          );
        Promise.allSettled(onClock.map((animation) => animation.finished)).then(
          resolve,
        );
      }),
  );

  const viewport = page.viewportSize();
  const documentHeight = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  const step = Math.round(viewport.height * 0.85);
  const failures = [];

  for (let pass = 0, top = 0; top < documentHeight; pass++, top += step) {
    await page.evaluate((y) => window.scrollTo(0, y), top);
    /* Style attributes rather than an injected stylesheet, throughout this
       function. The site's policy is style-src 'self', so a stylesheet added
       from here is blocked - correctly, and tests/policy.test.mjs is what
       keeps it that way. Attributes are the one loosening the policy makes,
       for ticket 09's staggered entrance, and they are enough here. */
    await page.evaluate(() => {
      /* The entrance comes off entirely rather than being paused, because what
         is being measured is the page a person reads. Frozen half way through,
         the measurement reports a contrast failure about a frame nobody
         reads. */
      for (const node of document.querySelectorAll("main, main *")) {
        node.style.animationName = "none";
      }
    });
    await nextFrame(page);

    /* The measurements are taken before the ink is hidden, so each probe
       carries the colour the text is really painted in. */
    const probes = await page.evaluate((selector) => {
      const found = [];
      /* The bar is fixed to the foot of the window, so the bottom band of the
         viewport belongs to it and not to whatever has scrolled under it.
         Clamping a probe to the viewport without clamping it to this instead
         samples through the bar, which is ink on ink and reports about 1.00 for
         a paragraph that is perfectly readable where a reader actually reads
         it. It was a sticky header until ticket 03 moved the chrome to the
         foot; the hazard is the same one, at the other end. */
      const barTop = document
        .querySelector("footer")
        .getBoundingClientRect().top;
      for (const node of document.querySelectorAll(selector)) {
        /* Only elements holding text of their own. A <section> wrapping three
           paragraphs would otherwise be measured across its whole area,
           including the gaps between them. */
        const ownText = [...node.childNodes].some(
          (child) => child.nodeType === 3 && child.textContent.trim(),
        );
        if (!ownText) continue;

        const rect = node.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) continue;
        if (rect.bottom <= 0 || rect.top >= barTop) continue;

        const style = getComputedStyle(node);
        /* Text painted in no colour of its own has nothing to measure. The
           redesign has none - the two gradient-clipped headings this guard was
           written for are gone - and it stays as the guard rather than as a
           special case, because the failure it prevents is a divide by a
           colour that is not there. */
        if (/,\s*0\)$/.test(style.color)) continue;

        /* An element's own borders are not the background behind its text.
           `.more` still hangs from a 2px rule in its own colour, and the
           channel rows and feature groups are separated by hairlines.
           Sampling those measures ink against a line and reports about 2 for
           a link that reads perfectly. */
        const edge = (side) =>
          Number.parseFloat(style[`border${side}Width`]) + 1;
        const x = Math.max(0, rect.x) + edge("Left");
        const y = Math.max(0, rect.y) + edge("Top");
        const box = {
          x,
          y,
          w: Math.min(rect.right, window.innerWidth) - x - edge("Right"),
          h: Math.min(rect.bottom, barTop) - y - edge("Bottom"),
        };
        /* What is left after the bar's band and the borders have been taken
           off has to still be a box. An element sliding under the fixed bar
           leaves a sliver, and a sliver of negative height samples points
           outside itself, which is how a link came to be measured against its
           own underline. */
        if (box.w < 8 || box.h < 8) continue;

        found.push({
          color: style.color,
          px: Number.parseFloat(style.fontSize),
          bold: Number.parseInt(style.fontWeight, 10) >= 700,
          what: `${node.tagName.toLowerCase()}: ${node.textContent.trim().slice(0, 40)}`,
          rect: box,
        });
      }
      return found;
    }, TEXT_PROBE);

    if (probes.length === 0) continue;

    /* The ink comes off so the camera sees only what is behind it, and goes
       back on straight afterwards so the next pass can read the colours
       again. Nothing on this site carries an inline colour of its own, so
       clearing the property restores the stylesheet's. */
    const paintText = (visible) =>
      page.evaluate((show) => {
        for (const node of document.querySelectorAll("main *")) {
          node.style.color = show ? "" : "transparent";
          node.style.webkitTextFillColor = show ? "" : "transparent";
        }
      }, visible);

    await paintText(false);
    /* The screenshot does not wait for a frame of its own, so without this the
       camera catches the page as it was, every sample lands on a letter, and
       the measurement quietly reports the ink's contrast against itself. The
       check below is what stops that failing silently if it comes back. */
    await nextFrame(page);
    const stillPainted = await page.evaluate(
      () =>
        [...document.querySelectorAll("main *")].filter(
          (node) => !/,\s*0\)$/.test(getComputedStyle(node).color),
        ).length,
    );
    assert.equal(
      stillPainted,
      0,
      "the ink did not come off before the screenshot",
    );

    const shot = (await page.screenshot()).toString("base64");
    await paintText(true);

    const measured = await decoder.evaluate(
      async ({ shot, probes }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${shot}`;
        await image.decode();

        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0);

        const channel = (n) => {
          const v = n / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        const luminance = ([r, g, b]) =>
          0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        const ratio = (front, back) => {
          const [bright, dark] = [luminance(front), luminance(back)].sort(
            (a, b) => b - a,
          );
          return (bright + 0.05) / (dark + 0.05);
        };

        /* The ink colour arrives as whatever the site serialised it to, which
         for anything defined as a mix is `color(srgb ...)` or `oklab(...)` on
         a 0-1 scale. Painted rather than parsed, for the reason written out in
         full at the token helper above. */
        const paintToRgb = (value) => {
          const swatch = document.createElement("canvas");
          swatch.width = 1;
          swatch.height = 1;
          const paint = swatch.getContext("2d", { willReadFrequently: true });
          paint.fillStyle = "#000000";
          paint.fillStyle = value;
          paint.fillRect(0, 0, 1, 1);
          const [r, g, b] = paint.getImageData(0, 0, 1, 1).data;
          return [r, g, b];
        };

        return probes.map((probe) => {
          const ink = paintToRgb(probe.color);
          /* It keeps well inside the box, which is not slack but accuracy. The
           question is what colour is behind the words, and an element's
           extreme edge is not behind its words: the corner of a 999px pill is
           outside the pill, the last row of `.more` is its pink underline and
           the first column of the support warning is its pink rule. Sampling
           those measures ink against ink and reports 1.02 for a control that
           the token ratios above already cover properly. */
          let worst = { ratio: Infinity, background: null };
          /* A grid rather than one central point, still. The aurora gradient was
           the original reason and it is gone, but a word can now sit near the
           edge of an ink field or a card, and the worst pixel under a wide
           paragraph is at one of its ends either way. */
          for (let i = 0; i <= 4; i++) {
            for (let j = 0; j <= 2; j++) {
              const x = Math.round(
                probe.rect.x + probe.rect.w * (0.1 + 0.2 * i),
              );
              const y = Math.round(
                probe.rect.y + probe.rect.h * (0.3 + 0.2 * j),
              );
              if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height)
                continue;
              const [r, g, b] = context.getImageData(x, y, 1, 1).data;
              const found = ratio(ink, [r, g, b]);
              if (found < worst.ratio)
                worst = { ratio: found, background: `rgb(${r}, ${g}, ${b})` };
            }
          }
          return { ...probe, ...worst };
        });
      },
      { shot, probes },
    );

    for (const probe of measured) {
      const floor = contrastFloor(probe);
      if (probe.ratio < floor) {
        failures.push(
          `${probe.what} is ${probe.color} on ${probe.background}: ${probe.ratio.toFixed(2)}, needs ${floor}`,
        );
      }
    }
  }

  return failures;
}

/* Both themes, both text sizes, both pages, and both widths. The width matters
   and was missed at first: this repository's accessibility floor names 390px,
   and 390 was covered for overflow and for target size but not for what a word
   is painted on. Composition changes with width, so a paragraph that clears its
   background on a desktop can land on something else on a phone - which is
   exactly what the motif did to the definition at 200% text before the sheet
   became a grid. */
for (const scheme of ["light", "dark"]) {
  for (const textSize of ["100%", "200%"]) {
    test(`${scheme} at ${textSize}: every word holds contrast against what is behind it`, async () => {
      const { context, page } = await visitor({ colorScheme: scheme });
      const decoder = await pixelDecoder();
      try {
        for (const width of [390, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          for (const suffix of Object.values(PAGE_PATHS)) {
            await page.goto(`${base}/en/${suffix}`);
            assert.equal(
              await themeNow(page),
              scheme,
              `asked for ${scheme} and got the other palette`,
            );
            await page.evaluate((size) => {
              document.documentElement.style.fontSize = size;
            }, textSize);

            const failures = await backgroundFailures(page, decoder.page);
            assert.deepEqual(
              failures,
              [],
              `/en/${suffix} at ${textSize} in ${scheme}, ${width}px`,
            );
          }
        }
      } finally {
        await decoder.close();
        await context.close();
      }
    });
  }
}

for (const scheme of ["light", "dark"]) {
  test(`${scheme}: the Guide navigation keeps text contrast on phone and desktop`, async () => {
    const { context, page } = await visitor({ colorScheme: scheme, javaScriptEnabled: false });
    try {
      for (const locale of ["en", "pl"]) {
        for (const width of [390, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`${base}${guidePath(locale, "stats")}`);
          if (width === 390) await page.locator(".mobile-selector summary").click();
          const ratios = await contrastTokens(page);
          for (const pair of ["text2OnBg", "text2OnSurface", "textOnSurface", "textOnSurface2"]) {
            assert.ok(ratios[pair] >= 4.5, `${locale} ${width}px ${pair}: ${ratios[pair]}`);
          }
          const colors = await page.evaluate((mobile) => {
            const nav = document.querySelector(mobile ? ".mobile-selector nav" : ".desktop-sidebar");
            const links = [...nav.querySelectorAll("a")];
            const current = nav.querySelector('[aria-current="page"]');
            const probe = document.createElement("span");
            document.body.append(probe);
            const token = (name, property) => {
              probe.style[property] = `var(${name})`;
              return getComputedStyle(probe)[property];
            };
            const result = {
              link: getComputedStyle(links.find((link) => link !== current)).color,
              current: getComputedStyle(current).color,
              currentBackground: getComputedStyle(current).backgroundColor,
              text2: token("--text-2", "color"),
              text: token("--text", "color"),
              surface2: token("--surface-2", "backgroundColor"),
            };
            probe.remove();
            return result;
          }, width === 390);
          assert.equal(colors.link, colors.text2);
          assert.equal(colors.current, colors.text);
          assert.equal(colors.currentBackground, colors.surface2);
        }
      }
    } finally {
      await context.close();
    }
  });
}

// The motion system (ticket 17)

/* Motion is only observable as computed style, so these read style where the
   rest of the file reads behaviour. What they are protecting is a claim the
   ticket makes twice: a Chromium visitor gets the whole thing with scripting
   switched off, and somebody who asked for reduced motion gets a finished
   page with nothing moving on it rather than a page missing its parts. */

/** The computed value of one property on the first match. */
const styleOf = (page, selector, property) =>
  page.evaluate(
    ([selector, property]) =>
      getComputedStyle(document.querySelector(selector))[property],
    [selector, property],
  );

test("scroll-driven motion runs with scripting switched off", async () => {
  /* No JavaScript at all: no hydration, no reveal.ts, nothing but the file the
     host served and the stylesheet it links. Everything asserted below is
     therefore CSS doing it. */
  const { context, page } = await visitor({ javaScriptEnabled: false });
  try {
    await page.goto(`${base}/en/`);

    /* The pinned sideways pan is gone with the strip that needed it. What is
       scroll-driven now is the flag rail down the margin, which fills as the
       page is read - and like the pan it is CSS, so it works here with no
       script to start it. */
    assert.ok(
      /fill/.test(await styleOf(page, ".rail", "animationName")),
      "the flag rail did not fill without scripting",
    );

    /* And nothing waits for a script that will not come: the arrivals mark
       what they hide themselves, so without them everything is drawn. */
    const clipped = await page
      .locator("main .wipe > *, main .rule > *")
      .evaluateAll((found) => found.map((node) => getComputedStyle(node).clipPath));
    assert.ok(clipped.length >= 12, `only ${clipped.length} pictures and rules found`);
    assert.ok(clipped.every((clip) => clip === "none"), "something is hidden without scripting");

    /* The motif without scripting is the motif holding still: the app's
       default flag, correctly stacked, no cycle and no breathing. It is not a
       degraded state and it is not an empty box, which is what the old
       stroke's <canvas>-based alternative would have been. */
    const rings = await page
      .locator(".splash .sun i")
      .evaluateAll((found) =>
        found.map((node) => getComputedStyle(node).backgroundColor),
      );
    assert.equal(
      rings.length,
      7,
      `the motif did not render without scripting: ${rings.length} rings`,
    );
    assert.equal(
      rings[0],
      "rgb(91, 206, 250)",
      `the motif is not the trans flag without scripting: ${rings[0]}`,
    );
    assert.equal(
      await styleOf(page, ".splash .sun", "animationName"),
      "none",
      "the motif is breathing without scripting, which nothing can have started",
    );
  } finally {
    await context.close();
  }
});

test("prose never moves: only pictures and rules arrive", async () => {
  /* Every block of text used to rise 20px as it scrolled in, thirty-five of
     them, and text sat half-faded beside text that was solid. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    const moving = await page
      .locator("main section p, main section h2, main section h3")
      .evaluateAll((found) =>
        found
          .filter((node) => getComputedStyle(node).animationName !== "none" || getComputedStyle(node).opacity !== "1")
          .map((node) => node.textContent.slice(0, 40)),
      );
    assert.deepEqual(moving, [], "text below the splash is animated");
  } finally {
    await context.close();
  }
});

test("reduced motion removes the pinning and the loops, and finishes the page", async () => {
  const { context, page } = await visitor({});
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${base}/en/`);

    /* The rail is not rendered at all rather than parked full: it tracks the
       scrollbar, so it is movement tied to reading, and somebody who asked for
       less of that asked for less of this. */
    assert.equal(
      await styleOf(page, ".rail", "display"),
      "none",
      "the flag rail is still shown with reduced motion",
    );
    /* And the band is not in the document either, so there is nothing frozen
       part way across a rule. */
    assert.equal(
      await page.locator(".rule .band").count(),
      0,
      "the travelling band is still rendered with reduced motion",
    );

    /* The motif is finished rather than absent: every ring painted, correctly
       stacked, simply not moving. The two infinite loops stop outright rather
       than being clamped short, because a 1ms infinite loop is a strobe. */
    assert.equal(
      await styleOf(page, ".splash .sun", "animationName"),
      "none",
      "the motif still breathes with reduced motion",
    );

    const stillRings = await page
      .locator(".splash .sun i")
      .evaluateAll((found) =>
        found.map((node) => ({
          colour: getComputedStyle(node).backgroundColor,
          transition: getComputedStyle(node).transitionProperty,
        })),
      );
    assert.equal(
      stillRings.length,
      7,
      "the motif lost rings with reduced motion",
    );
    assert.equal(
      stillRings[0].colour,
      "rgb(91, 206, 250)",
      `the motif is not resting on the trans flag: ${stillRings[0].colour}`,
    );
    assert.ok(
      stillRings.every((ring) => !ring.transition.includes("transform")),
      "a ring still transitions transform with reduced motion",
    );

    assert.equal(
      await page.locator("[data-reveal]").count(),
      0,
      "something is waiting to arrive with reduced motion",
    );
  } finally {
    await context.close();
  }
});

test("what is below the fold waits, and arrives when it is reached", async () => {
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    await page.waitForFunction(() => document.querySelector('[data-reveal="pending"]'));

    const waiting = page.locator('[data-reveal="pending"]');
    assert.ok(
      (await waiting.count()) > 0,
      "nothing was marked, so nothing below the fold would ever arrive",
    );

    /* Nothing already on screen is touched, because hiding what somebody is
       reading so it can fade back in is a flash in their face. */
    const aboveTheFold = await page.evaluate(
      () =>
        [...document.querySelectorAll('[data-reveal="pending"]')].filter(
          (node) => node.getBoundingClientRect().top < window.innerHeight,
        ).length,
    );
    assert.equal(
      aboveTheFold,
      0,
      "something the reader could already see was hidden",
    );

    /* A handle rather than the locator. `[data-reveal="pending"]` stops
       matching the moment the thing arrives, so a locator re-resolves to the
       next element still waiting and the assertion below would be about a
       different paragraph than the one that was scrolled to. */
    const first = await waiting.first().elementHandle();
    await first.scrollIntoViewIfNeeded();
    await first.evaluate(
      (node) =>
        new Promise((resolve) => {
          if (node.dataset.reveal === "in") return resolve(true);
          new MutationObserver((_, observer) => {
            if (node.dataset.reveal !== "in") return;
            observer.disconnect();
            resolve(true);
          }).observe(node, {
            attributes: true,
            attributeFilter: ["data-reveal"],
          });
        }),
    );
    assert.equal(
      await first.getAttribute("data-reveal"),
      "in",
      "an item scrolled into view never arrived",
    );

    /* And all of them end up drawn, once the reader has been past. */
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
    });
    await page.waitForTimeout(1200);
    const left = await page
      .locator("main .wipe > *, main .rule > *")
      .evaluateAll((found) => found.filter((node) => /[1-9]/.test(getComputedStyle(node).clipPath)).length);
    assert.equal(left, 0, `${left} pictures and rules are still covered at the foot of the page`);
  } finally {
    await context.close();
  }
});

for (const locale of ["en", "pl"]) {
  test(`${locale}: no caption is cut off at 200% text on a phone`, async () => {
    /* The pinned sideways strip is gone (ticket 03): eight placeholder frames a
       reader had to scroll horizontally through before meeting anything they
       illustrated, held at one window's height and clipped. The clip was the
       hazard - clipping the vertical axis as well cut 463px of English and
       415px of Polish off the bottom of every card at 200% text on a 390px
       screen, at exactly the text size somebody picks because they need it.

       The frames sit in the feature groups they belong to now, in an ordinary
       grid with nothing clipping them, so this measures the thing that
       actually mattered: is every caption's text inside its own element, and
       is every frame inside the document. */
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      let frames = 0;
      for (const path of [`/${locale}/`, `/${locale}/guide/`]) {
        await page.goto(`${base}${path}`);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        });
        await nextFrame(page);

        const cut = await page.evaluate(() =>
          [...document.querySelectorAll(".frames li")]
            .map((item) => {
              const caption = item.querySelector("p");
              return {
                screen: item.querySelector("h4").textContent,
                /* Overflowing its own box is the failure a clip would cause. */
                hidden: Math.round(caption.scrollHeight - caption.clientHeight),
              };
            })
            .filter((item) => item.hidden > 1),
        );
        assert.deepEqual(cut, [], `${path} cuts a caption off at 200% text`);

        frames += await page.locator(".frames li").count();
      }
      assert.equal(
        frames,
        8,
        `/${locale}/ and its guide render ${frames} frames, expected all eight`,
      );
    } finally {
      await context.close();
    }
  });
}

/* The motif (ticket 03). The flag sun replaces the hero stroke: the app's own
   home-screen motif, one concentric ring per stripe, cycling all eight flags.

   Three things about it can fail silently, and each has a test below. The ring
   stacking can invert, which paints one flat disc instead of a flag and looks
   deliberate. The stripe values can drift from the app's, which is the one
   thing making the two products look related. And the cycle can stop, which
   nothing else on the page would reveal. */

/** The sixteen stripe sequences the motif must be painted in, copied from the
    Journal repository's `--motif-stripes` (its src/lib/theme/palettes.css) the
    same way $lib/flags.ts copies them. Written out a second time here on
    purpose: this is the test asserting the two repositories agree, so reading
    the values from the code under test would assert nothing at all. */
const FLAG_STRIPES = [
  ["#5BCEFA", "#F5A9B8", "#FFFFFF", "#F5A9B8", "#5BCEFA"],
  ["#FCF434", "#FFFFFF", "#9C59D1", "#2C2C2C"],
  ["#FF76A4", "#FFFFFF", "#C011D7", "#2F2F2F", "#2F3CBE"],
  ["#D60270", "#D60270", "#9B4F96", "#0038A8", "#0038A8"],
  ["#D52D00", "#FF9A56", "#FFFFFF", "#D362A4", "#A30262"],
  ["#FF218C", "#FFD800", "#21B1FF"],
  ["#E40303", "#FF8C00", "#FFED00", "#008026", "#004CFF", "#732982"],
  ["#1A1A1A", "#B9B9B9", "#FFFFFF", "#B9F484", "#FFFFFF", "#B9B9B9", "#1A1A1A"],
  ["#078D70", "#26CEAA", "#98E8C1", "#FFFFFF", "#7BADE2", "#5049CB", "#3D1A78"],
  ["#B57EDC", "#FFFFFF", "#4A8123"],
  ["#7902AA", "#FFD800"],
  ["#000000", "#A3A3A3", "#FFFFFF", "#800080"],
  ["#7F7F7F", "#C4C4C4", "#9DD7EA", "#FFFFFF", "#9DD7EA", "#C4C4C4", "#7F7F7F"],
  ["#7F7F7F", "#C4C4C4", "#F3B5CD", "#FFFFFF", "#F3B5CD", "#C4C4C4", "#7F7F7F"],
  ["#F5A9B8", "#B57EDC", "#5BCEFA", "#B57EDC", "#F5A9B8"],
  ["#FFFFFF", "#DC143C"],
];

const hexToRgb = (hex) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const asRgb = (hex) => `rgb(${hexToRgb(hex).join(", ")})`;

/** The rings of one motif, outermost first, as the browser resolved them.

    A ring's radius is its own width, not a transform: the seam has to be a
    true 3px on every ring and a scaled border is a scaled seam (redesign
    ticket 08). So the scale reported here is the ring's width over the sun's,
    which is the same number the old transform carried. */
const ringsOf = (locator) =>
  locator.locator("i").evaluateAll((found) =>
    found.map((node) => {
      const style = getComputedStyle(node);
      const sun = Number.parseFloat(getComputedStyle(node.parentElement).width);
      return {
        colour: style.backgroundColor,
        scale: Number.parseFloat((Number.parseFloat(style.width) / sun).toFixed(4)),
        seam: style.borderTopWidth,
        z: Number.parseInt(style.zIndex, 10),
      };
    }),
  );

for (const scheme of ["light", "dark"]) {
  test(`${scheme}: the motif is the flag's own stripes, stacked largest first`, async () => {
    /* Stacking is the silent one. Ring 0 is the outermost and therefore the
       widest, so it has to paint underneath every ring inside it; reversed, it
       covers all seven and the motif is a single flat circle in one colour,
       which is exactly what this build shipped for one round. */
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.goto(`${base}/en/`);
      assert.equal(
        await themeNow(page),
        scheme,
        `asked for ${scheme} and got the other palette`,
      );
      await page.emulateMedia({ reducedMotion: "reduce" });

      const sun = page.locator(".splash .sun");
      const rings = await ringsOf(sun);

      /* Seven, always, whichever flag is up: agender is the widest at seven
         stripes and the node count is fixed at that so a flag change animates
         colour and scale instead of adding and removing elements. */
      assert.equal(
        rings.length,
        7,
        `the motif has ${rings.length} rings, expected 7`,
      );

      for (const [index, ring] of rings.entries()) {
        if (index === 0) continue;
        assert.ok(
          ring.z > rings[index - 1].z,
          `ring ${index} paints under ring ${index - 1}, so the motif is one flat disc`,
        );
        assert.ok(
          ring.scale <= rings[index - 1].scale,
          `ring ${index} is wider than ring ${index - 1}`,
        );
      }

      /* Reduced motion holds it on the trans flag, which is the app's default
         palette, so the colours are known exactly. */
      const trans = FLAG_STRIPES[0];
      for (const [index, hex] of trans.entries()) {
        assert.equal(
          rings[index].colour,
          asRgb(hex),
          `ring ${index} is ${rings[index].colour}, expected the trans flag's ${hex}`,
        );
      }
      /* The two rings trans has no stripe for park on top of the innermost
         real ring - same radius, same colour - rather than scaling to nothing.
         Zero was the first answer and it glitched: a ring that shrinks into the
         centre pops back out of nothing when a wider flag comes round, and
         because colour and transform run on different durations you catch a
         disc of the wrong hue on the way. Parked, a spare ring is invisible and
         has somewhere real to grow from. */
      const innermost = rings[trans.length - 1];
      for (const ring of rings.slice(trans.length)) {
        assert.equal(
          ring.scale,
          innermost.scale,
          "a spare ring is not parked on the innermost one, so the cycle will glitch",
        );
        assert.equal(
          ring.colour,
          innermost.colour,
          "a parked ring is a visible disc",
        );
      }

      /* The stripes are vivid and unmeasured on purpose, which is only safe
         because nothing reads on top of them. This is that rule as a test:
         the motif must not sit under any text. */
      const overlaps = await page.evaluate(() => {
        const box = document
          .querySelector(".splash .sun")
          .getBoundingClientRect();
        const hits = [];
        for (const node of document.querySelectorAll(
          ".splash h1, .splash p, .splash a",
        )) {
          const rect = node.getBoundingClientRect();
          if (
            rect.right > box.left &&
            rect.left < box.right &&
            rect.bottom > box.top &&
            rect.top < box.bottom
          ) {
            hits.push(node.textContent.trim().slice(0, 40));
          }
        }
        return hits;
      });
      assert.deepEqual(overlaps, [], "text is sitting on the raw flag stripes");
    } finally {
      await context.close();
    }
  });
}

test("the frames wear the live flag, a different stripe each", async () => {
  /* Three arrangements have stood here. The motif drawn inside each frame,
     which read as abstract art rather than as a place a picture goes. Then one
     flag pinned per frame, which made the strip a chart of all eight while
     everything else on the page showed one. Now: every frame takes a stripe of
     the live flag, a different one along each row, so a group of three is three
     of that flag's colours (Alicja's notes, 2026-08-28).

     Asserted as membership rather than against fixed colours, because which
     flag is up depends on when this runs. What must hold is that every frame's
     edge belongs to one and the same flag, and that a row does not paint itself
     one colour. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/guide/`);
    await page.waitForLoadState("networkidle");

    const frames = page.locator(".frames .frame");
    assert.equal(await frames.count(), 8, "the guide's tour is not eight frames");

    const edges = await frames.evaluateAll((found) =>
      found.map((node) => getComputedStyle(node).borderTopColor),
    );

    /* One of the sixteen flags has to account for all eight edges. */
    const owners = FLAG_STRIPES.filter((stripes) => {
      const palette = new Set(stripes.map(asRgb));
      return edges.every((edge) => palette.has(edge));
    });
    assert.ok(
      owners.length > 0,
      `the frames' edges are not all stripes of one flag: ${[...new Set(edges)].join(", ")}`,
    );

    /* And the largest group, four frames, is not four of the same. */
    const distinct = new Set(edges).size;
    assert.ok(
      distinct > 1,
      `every frame is the same colour, so a row is one colour rather than the flag's`,
    );

    /* The motif is not inside them any more. */
    assert.equal(
      await page.locator(".frames .sun").count(),
      0,
      "a frame is still drawing the motif inside itself",
    );
  } finally {
    await context.close();
  }
});

/** The Features cells, in the order the catalogue lists them, by the name
    their crop is captured under (scripts/capture-landing-screens.mjs). */
const CELL_SHOTS = ["day", "scale", "cell-hrt", "cell-surgeries", "cell-tryouts", "cell-eras", "cell-voice", "cell-summary"];

test("every feature shows a detail of its screen, and the first two show it large", async () => {
  /* Alicja asked for the cells to show what the app does rather than only say
     it (2026-11-30). Eight equal cells drew each crop 234px wide on a desktop,
     too small to read, so Journal and Look back have a row each. */
  const { context, page } = await visitor({});
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const locale of ["en", "pl"]) {
      await page.goto(`${base}/${locale}/`);
      await page.waitForLoadState("networkidle");
      const found = await page.locator(".holds > li").evaluateAll((nodes) =>
        nodes.map((cell) => {
          const image = cell.querySelector(".cell-shot img");
          const box = image.getBoundingClientRect();
          return {
            heading: cell.querySelector("h3").textContent.trim(),
            src: new URL(image.src).pathname,
            alt: image.alt.trim(),
            width: box.width,
            /* The rows of the shot that are showing, from its own 864. */
            rows: Math.round((box.height / box.width) * 864),
            panel: image.parentElement.clientHeight - box.height,
          };
        }),
      );
      assert.equal(found.length, CELL_SHOTS.length, `${locale}: the features and their crops do not pair up`);
      for (const [at, cell] of found.entries()) {
        assert.equal(cell.src, `/screens/${locale}-${CELL_SHOTS[at]}.webp`, `${locale} ${cell.heading}: wrong crop`);
        assert.ok(cell.alt && cell.alt !== cell.heading, `${locale} ${cell.heading}: the crop has no description of its own`);
        assert.ok(cell.width >= (at < 2 ? 440 : 300), `${locale} ${cell.heading}: the crop is ${cell.width}px wide`);
        assert.ok(cell.panel >= -1, `${locale} ${cell.heading}: the crop is taller than its panel, so it is cut`);
        const response = await page.request.get(base + cell.src);
        assert.equal(response.status(), 200, `${locale} ${cell.heading}: the crop is not in the build`);
      }
      /* The photo in the sample journal's milestone starts at row 597 of the
         English shot and 670 of the Polish, and it is a flat placeholder. */
      const eras = found[CELL_SHOTS.indexOf("cell-eras")];
      assert.ok(eras.rows < (locale === "en" ? 597 : 670), `${locale}: the Eras crop shows the placeholder photo`);
    }
  } finally {
    await context.close();
  }
});

test("a cell crop that arrives late fades in rather than appearing in one frame", async () => {
  /* The crops load lazily, so on a slow line one can arrive after its card
     has been revealed. It has to wait transparent and then fade, never swap
     the empty panel for the picture in a single frame. */
  const { context, page } = await visitor({});
  try {
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await page.route("**/screens/en-day.webp", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(`${base}/en/`);
    const image = page.locator(".holds > li").first().locator(".cell-shot img");
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector(".holds .cell-shot img")?.hasAttribute("data-pending"));
    assert.equal(await image.evaluate((node) => getComputedStyle(node).opacity), "0", "a crop still on its way is already showing");

    release();
    await page.waitForFunction(() => !document.querySelector(".holds .cell-shot img").hasAttribute("data-pending"));
    const travel = await image.evaluate((node) => {
      const style = getComputedStyle(node);
      return { property: style.transitionProperty, ms: Number.parseFloat(style.transitionDuration) * 1000 };
    });
    assert.ok(travel.property.includes("opacity") && travel.ms >= 100, `the crop arrives in ${travel.ms}ms on ${travel.property}`);
  } finally {
    await context.close();
  }
});

test("the motif cycles the flags, and stops only when the tab is hidden", async () => {
  /* The ambient loop. It is the one thing on this page that moves while a
     reader does nothing, so if it silently stopped nothing else would say so.

     It used to be gated on the splash motif being on screen, which is the usual
     advice for a nonessential loop and was wrong here: the loop does not drive
     that motif alone. Every section rule on the page is inked in the live flag,
     so gating on one element's visibility stopped the colour changing for a
     reader who had scrolled past the splash - which is most of the page
     (Alicja's note, 2026-08-28). What stays is the guard that matters, and it
     is the one this asserts second: a hidden tab keeps no timer at all. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");

    const sun = page.locator(".splash .sun");
    const lead = () =>
      sun.locator("i").first().evaluate((node) => getComputedStyle(node).backgroundColor);

    const first = await lead();
    await new Promise((resolve) => setTimeout(resolve, 6800));
    assert.notEqual(await lead(), first, `the motif did not change flag in one period, still ${first}`);

    /* Scrolled to the foot of the page, it keeps going. */
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const away = await lead();
    await new Promise((resolve) => setTimeout(resolve, 6800));
    assert.notEqual(
      await lead(),
      away,
      "the motif stopped cycling once the splash was scrolled past",
    );
  } finally {
    await context.close();
  }
});

test("a flag change sweeps in over the one before it", async () => {
  /* The rule's own motion, and the page's ambient layer (Alicja's note,
     2026-08-27). Two things stood here before and both were worse: a crossfade
     between two stripe sets, which muddied every colour through the middle of
     it, and a separate band of accent ink travelling the rule, which was a
     second moving thing with nothing to do with the flag underneath it.

     What is asserted is the mechanism, because the look is hers to judge: while
     a flag change is in flight a rule carries two layers, the top one clipped
     from the left, and when it lands it carries one again. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");

    const rule = page.locator(".rule").first();
    assert.equal(
      await rule.locator(".layer").count(),
      1,
      "a resting rule carries two layers",
    );

    /* The cycle turns over every six seconds; polling catches the sweep
       whichever phase this started in. */
    let swept = false;
    for (let tick = 0; tick < 90 && !swept; tick += 1) {
      if ((await rule.locator(".layer.sweeping").count()) === 1) swept = true;
      else await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(swept, "no flag change swept in over the rule in nine seconds");

    /* And it lands: the second layer is not left sitting on top for ever. */
    await new Promise((resolve) => setTimeout(resolve, 1600));
    assert.equal(
      await rule.locator(".layer").count(),
      1,
      "the sweep never landed, so the rule is still carrying two flags",
    );
  } finally {
    await context.close();
  }
});

for (const width of [320, 360, 390, 641, 820, 1040, 1280]) {
  test(`the page reserves room for the bar at ${width}px`, async () => {
    /* The chrome is fixed to the foot of the window, so the document has to
       reserve exactly as much room at its foot as the bar actually occupies.
       --footer-h is that reservation and it is a written number, not arithmetic
       - the controls decide the real height - so the two can drift apart, and
       when they do the last line of every page is under the bar.

       They did, from 641 to about 1040px, where the bar wrapped to a second
       row while the token still said one. */
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width, height: 844 });
      for (const suffix of Object.values(PAGE_PATHS)) {
        await page.goto(`${base}/en/${suffix}`);
        await page.evaluate(() => document.fonts.ready);
        const room = await page.evaluate(() => ({
          bar: Math.ceil(document.querySelector("footer").getBoundingClientRect().height),
          reserved: Math.ceil(
            Number.parseFloat(getComputedStyle(document.body).paddingBottom),
          ),
        }));
        assert.ok(
          room.reserved >= room.bar,
          `/en/${suffix} at ${width}px reserves ${room.reserved}px for a bar ${room.bar}px tall`,
        );
      }
    } finally {
      await context.close();
    }
  });
}

for (const width of [390, 1280]) {
  test(`every pointer target clears 44px at ${width}px`, async () => {
    /* WCAG 2.5.5, and this repository's own floor: 44px, the web one. The app's
       48px is Android's and applies to the app.

       Written after the audit found five controls under it, all of them
       inherited from the previous design rather than introduced by the
       redesign: both halves of each switch at 30px, the theme switch itself at
       38, the privacy link at 32, the back link at 27. The badges were the
       instructive ones - they measured 44 exactly in the stylesheet and 43.98
       once laid out, which is not clearing a floor.

       Measured as laid out, at both widths, because padding counts and a
       control that fits on a desktop row can be squeezed on a phone. */
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width, height: 844 });
      for (const suffix of Object.values(PAGE_PATHS)) {
        await page.goto(`${base}/en/${suffix}`);
        await page.evaluate(() => document.fonts.ready);
        const small = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              'a, button, [role="button"], input, select, summary',
            ),
          ]
            .map((node) => {
              const rect = node.getBoundingClientRect();
              return {
                what: `${node.tagName.toLowerCase()}.${String(node.className).split(" ")[0]}`,
                text: (node.textContent ?? "").trim().slice(0, 24),
                w: rect.width,
                h: rect.height,
              };
            })
            .filter(
              (box) => (box.w > 0 || box.h > 0) && (box.w < 44 || box.h < 44),
            )
            .map(
              (box) =>
                `${box.what} "${box.text}" is ${box.w.toFixed(1)}x${box.h.toFixed(1)}`,
            ),
        );
        assert.deepEqual(
          small,
          [],
          `/en/${suffix} at ${width}px has targets under 44px`,
        );
      }
    } finally {
      await context.close();
    }
  });
}

/** The colour each flag lends the action, per theme: the app's own --accent
    for that palette. Written out here rather than imported from $lib/flags,
    for the same reason FLAG_STRIPES is written out again - a test that reads
    the code under test asserts nothing. These are the values in the Journal
    repository's src/lib/theme/palettes.css, so this table disagreeing with
    the site is the site having drifted from the app. */
const FLAG_NAMES = [
  "trans",
  "nonbinary",
  "genderfluid",
  "bisexual",
  "lesbian",
  "pansexual",
  "rainbow",
  "agender",
  "gaymen",
  "genderqueer",
  "intersex",
  "asexual",
  "demiboy",
  "demigirl",
  "trigender",
  "polish",
];

const ACTION_FILL = {
  light: [
    "#B85272",
    "#7A3EB1",
    "#A31DB6",
    "#B7025F",
    "#BC3907",
    "#D00A72",
    "#63348F",
    "#4A7A22",
    "#08765F",
    "#7944A2",
    "#72009E",
    "#800080",
    "#347A98",
    "#A94D75",
    "#7950A4",
    "#B30E31",
  ],
  dark: [
    "#F0A3B6",
    "#C69DEB",
    "#E289F2",
    "#F272AE",
    "#FF9A56",
    "#FF74B8",
    "#C09EE8",
    "#AEEB76",
    "#6AD9BA",
    "#CAA1E6",
    "#D894F3",
    "#D586D5",
    "#9DD7EA",
    "#F3B5CD",
    "#CAA4E7",
    "#F4748E",
  ],
};

for (const scheme of ["light", "dark"]) {
  test(`${scheme}: the action is one flat colour and its label holds on every flag`, async () => {
    /* The action wears the live flag's own accent, so its background is eight
       different colours over a turn of the cycle rather than one product
       colour. Two things have to hold and they fail in different ways.

       It is flat. Until redesign ticket 08 this was a 120-degree ramp between
       that palette's two accents, which existed only because the app had a
       gradient on its own primary button; the app deleted that on 2026-09-09
       and this went with it. `background-image: none` is what says so about
       the element a visitor actually presses, rather than about a token.

       The label holds 4.5:1 on all eight, in both themes, which is sixteen
       backgrounds and not one. The app picked these colours to be sat on and
       its own palette test holds them; this re-measures them here because
       --on-accent is this site's own token and a change to it would be
       invisible on trans and wrong on nonbinary, whose 4.54 is the tightest
       of the sixteen.

       Measured in the page, so the colours are the browser's own and the
       theme is whichever one actually resolved. */
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.goto(`${base}/en/`);
      assert.equal(await themeNow(page), scheme, `asked for ${scheme} and got the other palette`);

      const painted = await page.evaluate(() => {
        const action = document.querySelector(".cta");
        const style = getComputedStyle(action);
        return { image: style.backgroundImage, colour: style.backgroundColor };
      });
      assert.equal(
        painted.image,
        "none",
        `the action is painted through ${painted.image}, and nothing on this site is a gradient any more`,
      );
      assert.equal(
        painted.colour,
        asRgb(ACTION_FILL[scheme][0]),
        "the action does not start on the trans palette's own accent",
      );

      const worst = await page.evaluate((fills) => {
        const paint = (value) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context.fillStyle = "#000000";
          context.fillStyle = value;
          context.fillRect(0, 0, 1, 1);
          const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
          return [r, g, b];
        };
        const channel = (n) => {
          const v = n / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        const luminance = ([r, g, b]) =>
          0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        const ratio = (front, back) => {
          const [bright, dark] = [luminance(front), luminance(back)].sort((a, b) => b - a);
          return (bright + 0.05) / (dark + 0.05);
        };

        const label = paint(
          getComputedStyle(document.documentElement).getPropertyValue("--on-accent").trim(),
        );
        let low = { ratio: Infinity, flag: null, fill: null };
        for (const [name, hex] of fills) {
          const found = ratio(label, paint(hex));
          if (found < low.ratio) low = { ratio: found, flag: name, fill: hex };
        }
        return low;
      }, FLAG_NAMES.map((name, at) => [name, ACTION_FILL[scheme][at]]));

      assert.ok(
        worst.ratio >= 4.5,
        `the action's label is ${worst.ratio.toFixed(2)} on ${worst.flag}'s ${worst.fill}, needs 4.5`,
      );
    } finally {
      await context.close();
    }
  });

  test(`${scheme}: the action without scripting is this theme's own accent`, async () => {
    /* The state nothing was watching. The live flag's accent is published onto
       the document by a script, and while it was a registered custom property a var()
       that resolved to nothing fell back to the value it was *registered* with -
       one value, for one theme. So a page with no scripting painted the
       button in whatever that registration happened to say, which on the
       two-colour version was a pair of raw trans stripes under a white label
       at 1.8:1, and on ticket 08's first cut was the light accent under the
       dark theme's near-black label at 3.7:1. Both were invisible to a test
       that read the recipe out of a token instead of reading the element. */
    const { context, page } = await visitor({ colorScheme: scheme, javaScriptEnabled: false });
    try {
      await page.goto(`${base}/en/`);
      const painted = await page.evaluate(() => {
        const style = getComputedStyle(document.querySelector(".cta"));
        return { image: style.backgroundImage, colour: style.backgroundColor };
      });
      assert.equal(painted.image, "none", "the action is a gradient without scripting");
      assert.equal(
        painted.colour,
        asRgb(ACTION_FILL[scheme][0]),
        `without scripting the ${scheme} action is painted ${painted.colour}`,
      );
    } finally {
      await context.close();
    }
  });
}

/** The band each flag lends the splash's field, and the ink that reads on it.
    Written out rather than imported, like every other table here. Seven are
    the app's own second colours; nonbinary's #9C59D1 is deepened 6% toward
    black because the app only sets large text on a field and this site sets
    the whole entry there. */
const FIELD_BANDS = [
  ["trans", "#F5A9B8", "#101820"],
  ["nonbinary", "#9354C4", "#FFFFFF"],
  ["genderfluid", "#C011D7", "#FFFFFF"],
  ["bisexual", "#0038A8", "#FFFFFF"],
  ["lesbian", "#FF9A56", "#101820"],
  ["pansexual", "#FFD800", "#101820"],
  ["rainbow", "#004CFF", "#FFFFFF"],
  ["agender", "#B9F484", "#101820"],
  ["gaymen", "#26CEAA", "#101820"],
  ["genderqueer", "#4A8123", "#FFFFFF"],
  ["intersex", "#FFD800", "#101820"],
  ["asexual", "#800080", "#FFFFFF"],
  ["demiboy", "#9DD7EA", "#101820"],
  ["demigirl", "#F3B5CD", "#101820"],
  ["trigender", "#B57EDC", "#101820"],
  ["polish", "#DC143C", "#FFFFFF"],
];

test("every word on the splash's field holds 4.5:1, on all sixteen flags", async () => {
  /* The pixel pass two sections up measures what is actually painted, and it
     can only ever see the flag that happens to be up when the page loads -
     trans, whose band carries black at 9.59:1 and would hide all seven of the
     others. The field cycles, so the whole set has to be measured as values.

     4.5 and not the app's 3:1. The app puts a door's title on the field and
     nothing smaller, so it answers to the large-text floor; here the
     pronunciation line and the sense sit on it too (Alicja, 2026-09-22: "we
     treat it as a header basically"), and they are small text. That is the
     whole reason nonbinary's band is deepened and the reason the secondary
     lines are not tinted back toward the field the way the privacy field's
     are: at 92% this measures 4.38 on nonbinary and 4.29 on genderfluid. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);

    const worst = await page.evaluate((bands) => {
      const paint = (value) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.fillStyle = "#000000";
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
        return [r, g, b];
      };
      const channel = (n) => {
        const v = n / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      const luminance = ([r, g, b]) =>
        0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      const ratio = (front, back) => {
        const [bright, dark] = [luminance(front), luminance(back)].sort((a, b) => b - a);
        return (bright + 0.05) / (dark + 0.05);
      };

      let low = { ratio: Infinity, flag: null };
      for (const [flag, fill, ink] of bands) {
        const found = ratio(paint(ink), paint(fill));
        if (found < low.ratio) low = { ratio: found, flag, fill, ink };
      }
      return low;
    }, FIELD_BANDS);

    assert.ok(
      worst.ratio >= 4.5,
      `${worst.flag}'s field is ${worst.ratio.toFixed(2)} under ${worst.ink}, needs 4.5`,
    );
  } finally {
    await context.close();
  }
});

test("the splash is a field of the live flag's band, and it is flat", async () => {
  /* The site's door. One field per act is the rule, so this is the splash's
     one and the act carries no second. Flat, like everything else here: the
     field is a solid band and not a wash. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    const splash = await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector(".splash"));
      const inside = [...document.querySelectorAll(".splash *")].filter((node) => {
        const own = getComputedStyle(node).backgroundColor;
        return own !== "rgba(0, 0, 0, 0)" && !node.closest(".sun");
      });
      return {
        fill: style.backgroundColor,
        image: style.backgroundImage,
        ink: style.color,
        painted: inside.map((node) => node.className),
      };
    });
    assert.equal(splash.fill, asRgb("#F5A9B8"), "the splash does not open on the trans flag's band");
    assert.equal(splash.ink, asRgb("#101820"), "the splash's ink is not the band's own");
    assert.equal(splash.image, "none", "the field is painted through an image");
    assert.deepEqual(
      splash.painted,
      [],
      "something inside the field carries a ground of its own, which is a second field",
    );
  } finally {
    await context.close();
  }
});

test("the scrollbar goes only where the rail replaces it", async () => {
  /* The two are a pair. The rail fills as the page is read, so it is already
     saying how far through a reader is and the scrollbar beside it is noise -
     but the rail is not rendered under reduced motion, and hiding the scrollbar
     there would leave no position indicator and nothing to drag. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    assert.equal(
      await styleOf(page, ":root", "scrollbarWidth"),
      "none",
      "the scrollbar is still drawn while the rail is showing",
    );

    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await styleOf(page, ".rail", "display"),
      "none",
      "the rail is showing with reduced motion, so this test is measuring the wrong pair",
    );
    assert.notEqual(
      await styleOf(page, ":root", "scrollbarWidth"),
      "none",
      "with the rail gone there is no scroll position indicator left at all",
    );
  } finally {
    await context.close();
  }
});

test("the flag rail fills with the scroll rather than starting full", async () => {
  /* The rail is the trans flag standing on end down the left margin, uncovered
     from the top as the page is read. It was reported full at the splash, which
     is the failure this guards: a scroll-driven animation whose timeline does
     not resolve falls back to its end state, so the rail looks finished before
     anything has been read and the one thing it was carrying is gone. Nothing
     covered its actual progress before - the earlier test only asked whether an
     animation was attached, which it would be either way. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.evaluate(() => document.fonts.ready);

    const covered = () =>
      page.evaluate(() => {
        const clip = getComputedStyle(document.querySelector(".rail")).clipPath;
        /* inset(0px 0px N%) - the third value is how much is still covered. */
        return Number.parseFloat(clip.match(/([\d.]+)%/)?.[1] ?? "0");
      });

    const atTop = await covered();
    assert.ok(atTop > 90, `the rail is already ${(100 - atTop).toFixed(1)}% full at the top`);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await nextFrame(page);
    const halfway = await covered();
    assert.ok(
      halfway < atTop - 20,
      `the rail did not fill on scroll: ${atTop.toFixed(1)}% covered at the top, ${halfway.toFixed(1)}% halfway`,
    );
  } finally {
    await context.close();
  }
});

test("pointer movement does not move the motif", async () => {
  /* The motif answers the clock and nothing else. A sun that tilted toward the
     pointer would be the one piece of motion on this page a reader could not
     escape by holding still, and it would be the first thing anybody reached
     for to make the splash livelier. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    const ring = page.locator(".splash .sun i").first();
    const before = await ring.evaluate(
      (node) => getComputedStyle(node).transform,
    );

    await page.mouse.move(20, 100);
    await page.mouse.move(1200, 600);
    await new Promise((resolve) => setTimeout(resolve, 250));

    assert.equal(
      await ring.evaluate((node) => getComputedStyle(node).transform),
      before,
      "the motif follows the pointer",
    );
  } finally {
    await context.close();
  }
});

// The design contract (redesign ticket 08)

/* Four rules the app's phase 10 language binds this site to, each asserted
   against what a browser computed rather than against what a stylesheet says.
   They exist because every one of them can be broken in a single line and
   none of them shows up in a screenshot until it is everywhere: a 20px corner
   among the 6px ones, a shadow under one card, a heading that fell back to
   the wrong face on the one page nobody opened.

   Each walks every element on every page the build produced, which is what
   makes them cheap to keep true and expensive to work around. */

/** Every element and every generated box on a page, as computed style. */
const everyBox = (page, properties) =>
  page.evaluate((properties) => {
    const found = [];
    const label = (node) => {
      const classes = [...node.classList].map((name) => `.${name}`).join("");
      return `${node.tagName.toLowerCase()}${classes}`;
    };
    for (const node of document.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(node, pseudo ?? undefined);
        /* A pseudo-element nobody drew has a computed style all the same, and
           reporting its inherited values would make every one of these tests
           a list of ghosts. */
        if (pseudo && (style.content === "none" || style.content === "normal")) continue;
        const values = {};
        for (const property of properties) values[property] = style[property];
        found.push({ what: label(node) + (pseudo ?? ""), ...values });
      }
    }
    return found;
  }, properties);

/** The pages a contract walk covers: the splash, the reference page and one
    Guide chapter, in both languages for the splash, because Polish is where a
    layout breaks first. */
const CONTRACT_PAGES = ["/en/", "/pl/", "/en/privacy/", "/en/guide/home/"];

test("every corner on the site is one the radius budget names", async () => {
  /* The app collapsed twenty-three distinct corners to one on its phase 10
     ticket and holds it there with a contract test; this is that test for the
     site, against the budget redesign ticket 08 wrote down.

     6px is --r-block, every surface this site builds. 8px is the switch's
     track, which is the app's own concentric exception - 8 around 6 at a 3px
     inset. 999px is a capsule and only the channel badges are one. 50% is the
     motif's rings. 26px is a phone frame, which is a drawing of a device
     rather than a surface of this site's. Anything else is a corner nobody
     decided. */
  const BUDGET = new Set(["0px", "6px", "8px", "999px", "50%", "26px"]);
  const { context, page } = await visitor({});
  try {
    const wrong = [];
    for (const path of CONTRACT_PAGES) {
      await page.goto(`${base}${path}`);
      const boxes = await everyBox(page, ["borderRadius"]);
      for (const box of boxes) {
        /* Per corner, because the shorthand computes to four values whenever
           they differ and an asymmetric corner is exactly the thing this
           budget lost on the way in. */
        for (const corner of box.borderRadius.split(/[\s/]+/).filter(Boolean)) {
          if (!BUDGET.has(corner)) wrong.push(`${path} ${box.what}: ${box.borderRadius}`);
        }
      }
    }
    assert.deepEqual([...new Set(wrong)], [], "corners outside the budget");
  } finally {
    await context.close();
  }
});

test("nothing on the site casts a shadow", async () => {
  /* The elevation ramp retired with the app's (its DIRECTION.md rule 4:
     surfaces separate with a line, not a plane). The app keeps one shadow,
     for the bar that genuinely floats over its content; this site tried to
     keep the same one for the same reason and measured it costing the running
     text its contrast floor - the reasoning is written at .bar in base.css.
     So: none, anywhere, and a rule that adds one has to come back here and
     say why. */
  const { context, page } = await visitor({});
  try {
    const lifted = [];
    for (const path of CONTRACT_PAGES) {
      await page.goto(`${base}${path}`);
      for (const box of await everyBox(page, ["boxShadow"])) {
        if (box.boxShadow !== "none") lifted.push(`${path} ${box.what}: ${box.boxShadow}`);
      }
    }
    assert.deepEqual([...new Set(lifted)], [], "something on the site is casting a shadow");
  } finally {
    await context.close();
  }
});

test("no gradient reaches the built site", async () => {
  /* Asserted rather than inspected, which is what the ticket asks for. The
     site had exactly one - the action's two-accent ramp - and it existed only
     because the app made exactly one exception for its own primary button.
     The app deleted that exception, so the argument for keeping this one went
     with it, and what is left has to be checked mechanically: a gradient is a
     one-line thing to add back and it never looks like a mistake. */
  const files = (await readdir(buildDirectory, { recursive: true })).filter((entry) =>
    /\.(css|html|svg)$/.test(entry),
  );
  const found = [];
  for (const file of files) {
    const body = await readFile(`${buildDirectory}/${file}`, "utf8");
    if (/(linear|radial|conic|repeating-\w+)-gradient\s*\(/.test(body)) found.push(file);
  }
  assert.deepEqual(found, [], "these built files paint through a gradient");
});

test("the faces served are the app's two, and the page is set in them", async () => {
  /* Nunito for reading and Outfit for structure, which is what the app is set
     in - its --font-body has been Nunito since the theme's first commit, and
     the "Outfit over DM Sans" this site ran on was a sentence about an app
     that never existed. DM Sans leaving the repository is half of it; the
     other half is that the page is actually painted in what it bundles, which
     a missing file would not fail loudly. */
  const fonts = (await readdir(`${buildDirectory}/fonts`)).filter((file) =>
    file.endsWith(".woff2"),
  );
  assert.deepEqual(
    fonts.sort(),
    [
      "nunito-latin-ext.woff2",
      "nunito-latin.woff2",
      "outfit-latin-ext.woff2",
      "outfit-latin.woff2",
    ],
    "the bundled faces are not the app's two, split the app's way",
  );

  const styles = (await readdir(buildDirectory, { recursive: true })).filter((entry) =>
    entry.endsWith(".css"),
  );
  for (const file of styles) {
    const body = await readFile(`${buildDirectory}/${file}`, "utf8");
    assert.ok(!/DM Sans/i.test(body), `${file} still names DM Sans`);
  }

  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.evaluate(() => document.fonts.ready);
    const set = await page.evaluate(() => {
      const first = (node) => getComputedStyle(node).fontFamily.split(",")[0].replaceAll('"', "");
      return {
        body: first(document.body),
        heading: first(document.querySelector("h2")),
        lede: first(document.querySelector(".lede p")),
        action: first(document.querySelector(".cta")),
        loaded: [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family),
      };
    });
    assert.equal(set.body, "Nunito", "the page does not read in Nunito");
    assert.equal(set.heading, "Outfit", "an act heading is not set in Outfit");
    /* The two the rebind moved off the display face: content is set in the
       body face, always (the app's rule 2), and a lede and a button label are
       content. */
    assert.equal(set.lede, "Nunito", "a lede is still set in the display face");
    assert.equal(set.action, "Nunito", "the action's label is still set in the display face");
    assert.ok(set.loaded.includes("Nunito"), "Nunito is declared but never loaded");
  } finally {
    await context.close();
  }
});

test("a flag change travels, and nothing arrives in one frame", async () => {
  /* No yanks, in Alicja's own terms: nothing painted at its destination
     before it travelled there, and no frame in which something is in neither
     place. Her instruction is that this is measured rather than judged, so
     this samples every property the change animates on every animation frame
     and reads the samples.

     Three things move on a flag change and they are three different
     mechanisms, which is why one of them passing says nothing about the other
     two: the action's fill is a transition on its own background, a ring's radius is a transition on transform, and the rule's
     sweep is a keyframed clip-path. The old build had a fourth case that
     looked fine at speed and was not - two flags with the same stripe count
     moved no ring at all - which is why the count of *distinct* values is
     what gets asserted rather than "it ended up different". */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");

    const samples = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const action = document.querySelector(".cta");
          const rings = [...document.querySelectorAll(".splash .sun i")];
          const frames = [];
          const started = performance.now();
          const sample = () => {
            frames.push({
              at: performance.now() - started,
              fill: getComputedStyle(action).backgroundColor,
              rings: rings.map((ring) => getComputedStyle(ring).width),
            });
            if (performance.now() - started < 9000) requestAnimationFrame(sample);
            else resolve(frames);
          };
          requestAnimationFrame(sample);
        }),
    );

    /* The fill. One flag change inside nine seconds, and the colour has to be
       caught somewhere between the two - a fill that lost its
       transition would jump, and would look identical in a screenshot. */
    const fills = samples.map((frame) => frame.fill);
    const distinctFills = new Set(fills);
    assert.ok(
      distinctFills.size >= 5,
      `the action's colour took ${distinctFills.size} values in nine seconds, so it is switching rather than travelling`,
    );

    /* The rings. Every ring that ends somewhere other than where it started
       has to have been caught in between, and no ring may reach its last
       value on the first frame it moves. */
    const ringCount = samples[0].rings.length;
    const stills = [];
    const jumps = [];
    for (let ring = 0; ring < ringCount; ring += 1) {
      const track = samples.map((frame) => frame.rings[ring]);
      const changed = track[0] !== track[track.length - 1];
      const distinct = new Set(track).size;
      if (changed && distinct < 4) {
        jumps.push(`ring ${ring} took ${distinct} values between two radii`);
      }
      if (distinct === 1) stills.push(ring);
    }
    assert.deepEqual(jumps, [], "a ring teleported between two radii");
    /* Not every ring resizes on every change - two flags with the same stripe
       count move none of them - so a still ring is only a defect if all of
       them are still, which would mean the wave stopped. */
    assert.ok(
      stills.length < ringCount,
      "no ring moved at all in nine seconds, so the motif's wave has stopped",
    );
  } finally {
    await context.close();
  }
});

test("the motion system ships no animation runtime at all", async () => {
  /* Ticket 18 added motion.dev for one job, choreographing the hero stroke.
     Ticket 03's redesign has no stroke, and everything that replaced it - the
     flag cycle, the breathing sun, the travelling band, the splash's
     circle - is CSS driven by tokens, plus one small IntersectionObserver for
     the pictures and rules that arrive. So the dependency
     went with the stroke rather than being kept in case.

     This is a landing page whose whole argument is that the app holds nothing
     back. Shipping an animation library to slide some paragraphs upward would
     be the page contradicting itself in the network tab. */
  const manifest = JSON.parse(
    await readFile(
      fileURLToPath(new URL("../package.json", import.meta.url)),
      "utf8",
    ),
  );
  const runtime = Object.keys(manifest.dependencies ?? {}).sort();
  assert.deepEqual(runtime, [], "expected no runtime dependencies at all");

  /* Matched whole, not as substrings. "motion" inside a package name catches
     half the ecosystem and "aos" catches any word containing it, and a test
     that fails on an innocent dependency gets deleted rather than fixed. */
  const banned = new Set([
    "gsap",
    "framer-motion",
    "animejs",
    "lenis",
    "aos",
    "lottie-web",
    "@rive-app/canvas",
    "@rive-app/webgl",
    "@lottiefiles/dotlottie-web",
  ]);
  for (const name of Object.keys(manifest.devDependencies ?? {})) {
    assert.ok(
      !banned.has(name),
      `${name} is an animation library, and this site animates itself in CSS`,
    );
  }
});

/* Ticket 10's shape: four promises under the action, eight things the app
   holds in the order Alicja gave, eight frames after them with Export left in
   its group, and the two corrections the fact check made to the copy. */
const HOLDS = {
  en: ["Journal", "Look back", "HRT", "Surgeries", "Tryouts", "Eras", "Voice", "Clinician summary"],
  pl: ["Dziennik", "Statystyki", "HRT", "Operacje", "Próbowanie", "Ery", "Głos", "Zestawienie dla lekarza"],
};
const PALETTE_LEAD = { en: "Sixteen palettes", pl: "Szesnaście palet" };

for (const locale of ["en", "pl"]) {
  test(`${locale}: the eight holds sit in order and the tour is in the guide`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/`);
      /* The promise strip is gone: the tagline says its short form, and the
         sections after the features say each promise in full, once. */
      assert.equal(await page.locator(".promises").count(), 0);
      assert.deepEqual(
        await page.locator(".features .holds h3").allInnerTexts(),
        HOLDS[locale],
      );
      assert.equal(await page.locator(".group .frames li").count(), 0);
      const main = await page.locator("main").innerText();
      assert.ok(main.includes(PALETTE_LEAD[locale]), "the palette count is not sixteen");
      assert.ok(!/ko-fi/i.test(main), "Ko-fi is on the page before its link is live");
      await page.goto(`${base}/${locale}/guide/`);
      assert.equal(await page.locator("article .frames li").count(), 8);
    } finally {
      await context.close();
    }
  });
}

// The landing audit of 2026-12-24

for (const [width, height] of [[1280, 720], [1366, 768], [1024, 768], [1440, 900], [390, 844], [360, 740]]) {
  test(`the first action is on the first screen at ${width}x${height}`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width, height });
      for (const locale of ["en", "pl"]) {
        await page.goto(`${base}/${locale}/`);
        await page.evaluate(() => document.fonts.ready);
        const { action, bar } = await page.evaluate(() => ({
          action: document.querySelector(".way.primary").getBoundingClientRect().bottom,
          bar: document.querySelector("footer").getBoundingClientRect().top,
        }));
        assert.ok(action <= bar, `${locale}: the button ends at ${action} and the bar starts at ${bar}`);
      }
    } finally {
      await context.close();
    }
  });
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`Get it on Android lands on the Android heading and a store at ${width}px`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}/en/#get-it`);
      await page.evaluate(() => document.fonts.ready);
      const landed = await page.evaluate(() => {
        const target = document.getElementById("get-it");
        return {
          heading: target.querySelector("h3")?.textContent,
          top: target.getBoundingClientRect().top,
          store: document.querySelector(".channels li p").getBoundingClientRect().bottom,
          bar: document.querySelector("footer").getBoundingClientRect().top,
        };
      });
      assert.equal(landed.heading, "On Android");
      assert.ok(landed.top >= 0 && landed.top < 100, `the heading landed at ${landed.top}`);
      assert.ok(landed.store <= landed.bar, `the first store ends at ${landed.store}, under the bar at ${landed.bar}`);
    } finally {
      await context.close();
    }
  });
}

test("the browser's Back does not replay the scroll, and an in-page link does travel", async () => {
  const { context, page } = await visitor({});
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    const positions = (act) =>
      page.evaluate(
        (act) =>
          new Promise((resolve) => {
            const seen = [];
            if (act === "back") history.back();
            else document.querySelector('a[href="#get-it"]').click();
            const started = performance.now();
            const sample = () => {
              seen.push(Math.round(scrollY));
              if (performance.now() - started < 1800) requestAnimationFrame(sample);
              else resolve([...new Set(seen)]);
            };
            requestAnimationFrame(sample);
          }),
        act,
      );
    const travelled = await positions("link");
    assert.ok(travelled.length > 10, `the in-page link jumped: ${travelled}`);
    await page.locator(".more").click();
    await page.waitForURL("**/privacy/");
    const returned = await positions("back");
    assert.ok(returned.length <= 4, `Back scrolled through ${returned.length} positions`);
    assert.ok(returned.at(-1) > 1000, `Back did not return to where the reader was: ${returned}`);
  } finally {
    await context.close();
  }
});

test("the splash's words are always one flag's ink on that flag's field", async () => {
  /* The field and the ink used to ease from one flag to the next together, and
     on ten of the sixteen changes they met: the words were gone for part of a
     second. Sampled on every frame of two changes. */
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    const { pairs, opened } = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const pairs = new Set();
          const opened = new Set();
          const started = performance.now();
          const sample = () => {
            for (const field of document.querySelectorAll(".splash, .splash-next")) {
              const word = getComputedStyle(field.querySelector(".tagline")).color;
              pairs.add(`${getComputedStyle(field).backgroundColor}|${word}`);
              if (field.matches(".splash-next")) opened.add(getComputedStyle(field).clipPath);
            }
            if (performance.now() - started < 11500) requestAnimationFrame(sample);
            else resolve({ pairs: [...pairs], opened: opened.size });
          };
          requestAnimationFrame(sample);
        }),
    );
    const finished = new Set(FIELD_BANDS.map(([, fill, ink]) => `${asRgb(fill)}|${asRgb(ink)}`));
    assert.deepEqual(pairs.filter((pair) => !finished.has(pair)), [], "the words were painted in a colour between two flags");
    assert.ok(pairs.length >= 2, "no flag change was seen");
    assert.ok(opened >= 10, `the new field took ${opened} shapes, so it switched rather than opened`);
  } finally {
    await context.close();
  }
});

test("the flag cycle can be paused and started again", async () => {
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Pause the flags" }).click();
    await page.waitForTimeout(1500);
    const field = () => styleOf(page, ".splash", "backgroundColor");
    const held = await field();
    await page.waitForTimeout(5600);
    assert.equal(await field(), held, "the flag changed while paused");
    assert.equal(await styleOf(page, ".splash .sun", "animationPlayState"), "paused");
    await page.getByRole("button", { name: "Play the flags" }).click();
    await page.waitForTimeout(6300);
    assert.notEqual(await field(), held, "the flags did not start again");
  } finally {
    await context.close();
  }
});

for (const scheme of ["light", "dark"]) {
  test(`${scheme}: the focus ring on the privacy field holds 3:1`, async () => {
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.goto(`${base}/en/`);
      await page.keyboard.press("Tab");
      await page.locator(".field .more").focus();
      const [ring, field] = await page.evaluate(() => [
        getComputedStyle(document.activeElement).outlineColor,
        getComputedStyle(document.querySelector(".field")).backgroundColor,
      ]);
      const luminance = (colour) => {
        const [r, g, b] = colour.match(/[\d.]+/g).slice(0, 3).map((n) => {
          const v = Number(n) / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [bright, dark] = [luminance(ring), luminance(field)].sort((a, b) => b - a);
      const ratio = (bright + 0.05) / (dark + 0.05);
      assert.ok(ratio >= 3, `the ring is ${ratio.toFixed(2)}:1 on the field`);
    } finally {
      await context.close();
    }
  });
}

for (const scheme of ["light", "dark"]) {
  test(`a ${scheme} system finds the theme control on its own word before the page's scripts arrive`, async () => {
    /* The control used to be drawn on Light and correct itself on hydration.
       Every module is held back; only the inline script in the head runs. */
    const { context, page } = await visitor({ colorScheme: scheme });
    try {
      await page.route("**/*.js", (route) => route.abort());
      await page.goto(`${base}/en/`);
      const seen = await page.evaluate(() => {
        const thumb = document.querySelector(".theme-control .switch-thumb").getBoundingClientRect();
        const over = [...document.querySelectorAll(".theme-control button")].find((button) => {
          const box = button.getBoundingClientRect();
          const middle = thumb.left + thumb.width / 2;
          return thumb.width > 0 && middle > box.left && middle < box.right;
        });
        return { word: over?.textContent.trim(), pressed: over?.getAttribute("aria-pressed") };
      });
      assert.equal(seen.pressed, null, "the page hydrated, so this proves nothing");
      assert.equal(seen.word, scheme === "dark" ? "Dark" : "Light");
    } finally {
      await context.close();
    }
  });
}

test("the last theme pressed wins, even while an earlier press waits for its picture", async () => {
  const { context, page } = await visitor({});
  try {
    await page.route("**/splash/*dark*", () => {});
    await page.goto(`${base}/en/`);
    await page.locator('.theme-control [aria-pressed="true"]').waitFor();
    await page.evaluate(() => {
      const [light, dark] = document.querySelectorAll(".theme-control button");
      dark.click();
      setTimeout(() => light.click(), 100);
    });
    await page.waitForTimeout(1200);
    const pressed = await page.locator('.theme-control [aria-pressed="true"]').innerText();
    assert.equal(pressed.trim(), "Light");
    assert.equal(await themeNow(page), "light", "the page went dark after Light was pressed last");
  } finally {
    await context.close();
  }
});

test("a theme pressed just before leaving the page is still remembered", async () => {
  const { context, page } = await visitor({});
  try {
    await page.route("**/splash/*dark*", () => {});
    await page.goto(`${base}/en/`);
    await page.locator('.theme-control [aria-pressed="true"]').waitFor();
    await page.evaluate(() => {
      document.querySelectorAll(".theme-control button")[1].click();
      location.reload();
    });
    await page.waitForEvent("load");
    assert.equal(await themeNow(page), "dark", "leaving early lost the theme that was pressed");
  } finally {
    await context.close();
  }
});

test("coming back to the splash finds it on the flag the page is on", async () => {
  const { context, page } = await visitor({});
  try {
    await page.goto(`${base}/en/`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(6300);
    await page.getByRole("button", { name: "Pause the flags" }).click();
    await page.waitForTimeout(1200);
    const held = await styleOf(page, ".splash", "backgroundColor");
    assert.notEqual(held, asRgb(FIELD_BANDS[0][1]), "no flag change happened, so this proves nothing");
    await page.locator(".more").click();
    await page.waitForURL("**/privacy/");
    await page.getByRole("link", { name: "engender", exact: true }).click();
    await page.waitForURL(`${base}/en/`);
    await page.locator(".splash").waitFor();
    assert.equal(await styleOf(page, ".splash", "backgroundColor"), held);
    assert.equal(await page.locator(".splash-next").count(), 0, "a paused page played a flag change");
  } finally {
    await context.close();
  }
});

for (const locale of ["en", "pl"]) {
  test(`${locale}: the privacy policy dates itself on its own line and its addresses are links`, async () => {
    const { context, page } = await visitor({});
    try {
      await page.goto(`${base}/${locale}/privacy/`);
      const updated = await page.locator(".updated").innerText();
      assert.match(updated, /\d{4}(-\d\d-\d\d)?$/, `the date line runs on: ${updated}`);
      assert.ok((await page.locator(".intro").innerText()).startsWith("engender"));
      const plain = await page.locator("article p").evaluateAll((found) =>
        found.flatMap((node) => {
          const copy = node.cloneNode(true);
          for (const link of copy.querySelectorAll("a")) link.remove();
          return copy.textContent.match(/https:\/\/\S+|\S+@\S+/g) ?? [];
        }),
      );
      assert.deepEqual(plain, [], "an address is plain text");
      const hrefs = await page.locator('article a[href^="https:"], article a[href^="mailto:"]').evaluateAll((found) => found.map((a) => a.getAttribute("href")));
      assert.ok(hrefs.length >= 5 && hrefs.every((href) => !/[.,)]$/.test(href)), `a link swallowed its punctuation: ${hrefs}`);
    } finally {
      await context.close();
    }
  });
}

for (const [size, width] of [["a browser font size of 32px", 390], ["a browser font size of 32px", 320]]) {
  test(`${size} at ${width}px keeps every page in the window and the bar off the text`, async () => {
    const large = await launchChromium({ args: ["--blink-settings=defaultFontSize=32"] });
    try {
      const page = await large.newPage({ viewport: { width, height: 844 } });
      for (const locale of ["en", "pl"]) {
        await page.goto(`${base}/${locale}/`);
        await page.evaluate(() => document.fonts.ready);
        const found = await page.evaluate(() => ({
          root: getComputedStyle(document.documentElement).fontSize,
          wide: document.documentElement.scrollWidth,
          bar: getComputedStyle(document.querySelector("footer")).position,
          cut: [...document.querySelectorAll(".nameplate p, .claim p, .way, footer a, footer button")]
            .filter((node) => node.getClientRects().length && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== "inline")
            .map((node) => node.textContent.trim()),
        }));
        assert.equal(found.root, "32px", "the browser ignored the font size, so this proves nothing");
        assert.ok(found.wide <= width, `/${locale}/ is ${found.wide}px wide`);
        assert.equal(found.bar, "static", "the bar still covers the page at this size");
        assert.deepEqual(found.cut, [], `/${locale}/ cuts text off`);
      }
    } finally {
      await large.close();
    }
  });
}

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
process.exit(finish("All landing-site browser tests passed"));
