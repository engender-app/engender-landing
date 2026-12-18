import en from '../../messages/en.json' with { type: 'json' };
import pl from '../../messages/pl.json' with { type: 'json' };

/** Where the site is served from: the project's own domain, bought in
    November 2026 and hosted on the lh.pl account.

    The canonical link, both alternates, `x-default`, the sitemap and the
    robots policy are all derived from this, so it changes here once. The copy
    in tests/site.test.mjs is deliberate and changes with it. */
export const SITE_ORIGIN = 'https://engender.app';

/** The production Journal, which has an origin of its own and shares nothing
    with this one (ADR-0019 in the Journal repository). A journal belongs to
    its origin, so this host does not change once people keep journals there.

    The trailing slash is deliberate and the whole URL is the point: Start
    journal is a plain link to this and nothing else. No campaign parameter, no
    referral identifier, and none of this site's language or theme state. The
    browser tests assert it character for character, so changing it is a
    deliberate edit here as well as in tests/site.test.mjs. */
  export const JOURNAL_URL = 'https://journal.engender.app/';

/** The Journal reads `?install` and offers to install itself: a browser only
    installs an app from its own origin, and this site is a different one
    (ADR-0019 in the Journal repository). */
export const JOURNAL_INSTALL_URL = `${JOURNAL_URL}?install`;

/** The public demo: the same app opened on an invented journal, on an origin
    of its own like the Journal's (public-demo spec in the Journal repository).
    A plain link, nothing appended. It serves its first build at the v1.3.0
    release, so before then it answers 500 and scripts/check-links.mjs says so. */
export const DEMO_URL = 'https://demo.engender.app/';

/** The public source, which the support section's copy invites a reader to go
    and read. Named in `.agents/product-marketing.md` under Evidence, and the
    reason the privacy claims on this site are checkable rather than asserted.

    The link's label is this string with the scheme taken off rather than a
    phrase in the message catalogue, and that is deliberate twice over: a URL is
    not copy and needs no translation, and a reader deciding whether to trust
    this page is better served by seeing where the link goes than by being
    invited to click something. */
export const SOURCE_URL = 'https://github.com/engender-app/engender';
export const RELEASES_URL = `${SOURCE_URL}/releases/latest`;
/** engender's page on F-Droid, which builds the app from the public source. */
export const FDROID_URL = 'https://f-droid.org/packages/dev.engender.app/';

/** This site's IndexNow key. IndexNow is how Bing, Yandex and the engines
    built on them hear that a page changed without waiting for a crawl, and
    Bing's index is the one several AI answer engines search. The key is
    public by design: production builds serve it at `/<key>.txt` to prove the
    site owns it, and the deploy names it when it pings. Changing it is safe;
    the next deploy simply proves the new one. */
export const INDEXNOW_KEY = '7839d22266f407bd356c523bb17e7908';

/** The licence the page names, as the text a machine can follow. */
export const LICENSE_URL = 'https://www.gnu.org/licenses/gpl-3.0.html';

export const LOCALES = ['en', 'pl'] as const;
export type Locale = (typeof LOCALES)[number];

/** The locale a visitor gets when their browser asks for neither of ours. */
export const FALLBACK_LOCALE: Locale = 'en';

/** Where a language choice is remembered. This origin only: nothing here is
    readable from the Journal, and nothing here reads Journal state. */
export const LANGUAGE_KEY = 'gd-landing-language';

/* Not annotated, so that the two files having different keys is a type error
   rather than a missing string on the Polish page. */
export const messages = { en, pl };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** The Guide's eleven chapters (spec, "Chapters and tickets"), in the order
    the sidebar and `pathFor` both use. */
export const GUIDE_CHAPTERS = [
  'getting-started',
  'home',
  'calendar',
  'stats',
  'health',
  'steps',
  'support',
  'media',
  'settings',
  'privacy',
  'contributing',
] as const;
export type GuideChapter = (typeof GUIDE_CHAPTERS)[number];

/** The site's pages. All but one exist in both languages, and each of those
    is a location a person can be sent to and a search engine can index, which
    is why the language control switches page-for-page rather than dropping a
    reader who is halfway through the privacy page back onto the landing page
    in their other language. `localesOf` names the exception.

    A union rather than a `LOCALES`-style array, because nothing iterates the
    pages: routes are files on disk and the sitemap is generated from the built
    directory. Guide chapters are a template literal on `GuideChapter` rather
    than eleven names spelled out here, so the chapter list stays the one
    place that enumerates them. */
export type Page = 'landing' | 'privacy' | 'packs' | 'feedback' | `guide-${GuideChapter}`;

/** The languages a page exists in. The feedback page is Polish only: it is
    for the people in the Google Play closed test, who are recruited in
    Polish, so it has no English twin, no alternates and no language control
    that could lead to one. */
export function localesOf(page: Page): readonly Locale[] {
  return page === 'feedback' ? ['pl'] : LOCALES;
}

/** Pages that are for the people given their link rather than for search:
    every build keeps a noindex in them, the sitemap and llms.txt leave them
    out, and they get no markdown copy. The feedback page is the only one, a
    form for testers that answers no question a search could ask. */
export const UNLISTED_PAGES: readonly Page[] = ['feedback'];

/** The unlisted pages as the origin-relative paths the build scripts see. */
export const unlistedPaths = (): string[] =>
  UNLISTED_PAGES.flatMap((page) => localesOf(page).map((locale) => pathFor(locale, page)));

/** A guide chapter's own `Page`, for the sidebar and the route components -
    both build a chapter's URL and neither should spell out the `guide-`
    prefix by hand. */
export function guidePage(chapter: GuideChapter): Page {
  return `guide-${chapter}`;
}

/** The one named hub the sidebar groups chapters under, matching
    `guide.hubLabels` in the message catalogue - a union rather than `string`
    so a typo here is a compile error at the definition site rather than an
    `undefined` label read out of the catalogue at the sidebar's. */
export type GuideHub = 'transition';

/** The sidebar's grouping, matching the app's own hub structure (spec,
    "Navigation: footer link and sidebar"): Getting started; Home, Calendar,
    Stats; the Transition tab's Health, Steps, Support and Media; Settings;
    Privacy; Contributing. `hub` names the group in the message catalogue's
    `guide.hubLabels`, or is `null` for a chapter with no hub of its own. */
export const GUIDE_HUBS: ReadonlyArray<{ hub: GuideHub | null; chapters: readonly GuideChapter[] }> =
  [
    { hub: null, chapters: ['getting-started'] },
    { hub: null, chapters: ['home', 'calendar', 'stats'] },
    { hub: 'transition', chapters: ['health', 'steps', 'support', 'media'] },
    { hub: null, chapters: ['settings'] },
    { hub: null, chapters: ['privacy'] },
    { hub: null, chapters: ['contributing'] },
  ];

/** Trailing slash, so the managed host serves `<locale>/index.html` and the URL
    a person copies is the one the alternates and the canonical link name.

    Root-relative rather than run through `resolve()` from `$app/paths`: that
    exists to prefix a configured base path, and this site is served from the
    root of an origin it has to itself.

    A guide chapter nests under `/guide/`, and Getting started sits at
    `/guide/` itself rather than `/guide/getting-started/` - the same way the
    landing page sits at `/` rather than at a name of its own. */
export function pathFor(locale: Locale, page: Page = 'landing'): string {
  if (page === 'landing') return `/${locale}/`;
  if (page === 'guide-getting-started') return `/${locale}/guide/`;
  if (page.startsWith('guide-')) return `/${locale}/guide/${page.slice('guide-'.length)}/`;
  return `/${locale}/${page}/`;
}

/** What `x-default` names for a page.

    The landing page has `/`, which asks the browser what it reads and sends it
    on. No other page has an equivalent, and building one would mean a second
    copy of that redirect for every page the site grows. `x-default` is the
    version served when none of the alternates match, so for those pages it is
    the fallback locale's, which is what a visitor asking for neither language
    would get anyway. */
export function defaultPathFor(page: Page): string {
  return page === 'landing' ? '/' : pathFor(FALLBACK_LOCALE, page);
}

/** The description a page's head carries: `meta`'s own entry for the landing
    and privacy pages, and a guide chapter's own description for every guide
    page - eleven near-identical `meta` entries would just be those chapter
    descriptions copied a second time. */
export function metaDescriptionFor(locale: Locale, page: Page): string {
  /* Polish only, so its strings are only in the Polish catalogue. */
  if (page === 'feedback') return messages.pl.meta.feedback.description;
  const m = messages[locale];
  if (page === 'landing' || page === 'privacy' || page === 'packs') return m.meta[page].description;
  return m.guide.chapters[page.slice('guide-'.length) as GuideChapter].description;
}

/** The picture a link preview shows: the app's Play Store feature graphic,
    one per language, copied in from `fastlane/metadata/android/<locale>/
    images/featureGraphic.png` in the Journal repository. A shared link and
    the store listing then show the same picture with the same line. Copy
    them across again when the store graphic changes; a test reads the
    dimensions below back out of both files. */
export const SOCIAL_CARD = {
  path: (locale: Locale) => `/social-card-${locale}.png`,
  width: 1024,
  height: 500,
} as const;

/** `og:locale` wants a language and a region, unlike `hreflang`, which is
    happy with a language. British English, because that is what the copy is
    written in ("colour", "Coloured by mood"). */
const OG_LOCALES: Record<Locale, string> = { en: 'en_GB', pl: 'pl_PL' };

/** The other language, for `og:locale:alternate`. A map rather than a search
    through `LOCALES`, which would need a fallback for a case two languages
    cannot produce. A third language is then a type error here, which is the
    right place to notice that the tag can carry more than one value. */
const OTHER_LOCALE: Record<Locale, Locale> = { en: 'pl', pl: 'en' };

/** The Open Graph tags a page's head carries, as property and content in the
    order they are written.

    The URL is passed in rather than derived, because the language gateway at
    `/` needs a card too and it is not one of the pages `pathFor` knows: it is
    the URL somebody copies out of the address bar before they have picked a
    language, so it is the one most likely to be pasted somewhere. */
export function socialTags(preview: {
  locale: Locale;
  url: string;
  title: string;
  description: string;
  /** False for a page with no twin in the other language. */
  translated?: boolean;
}): Record<string, string> {
  const tags: Record<string, string> = {
    'og:type': 'website',
    'og:site_name': messages[preview.locale].pageTitle,
    'og:title': preview.title,
    'og:description': preview.description,
    'og:url': preview.url,
    'og:locale': OG_LOCALES[preview.locale],
    'og:locale:alternate': OG_LOCALES[OTHER_LOCALE[preview.locale]],
    'og:image': SITE_ORIGIN + SOCIAL_CARD.path(preview.locale),
    'og:image:width': String(SOCIAL_CARD.width),
    'og:image:height': String(SOCIAL_CARD.height),
    'og:image:alt': messages[preview.locale].meta.cardAlt,
  };
  if (preview.translated === false) delete tags['og:locale:alternate'];
  return tags;
}

/** What the site says about itself and the app, as the one JSON-LD block a
    page's head carries: the gateway and both landing pages, nowhere else.

    Every property is a claim the page makes in words a visitor can read,
    which is the whole rule for this block, and what is missing is the point.
    The vocabulary offers a rating, an offer, a review count and an aggregate
    of the three, and this project has none of them, so a listing that showed
    stars would be an invention in the format most likely to be believed.
    Refusing the offer costs the software-application rich result, which
    needs a price. Nobody is named as an author or a publisher, which is the
    site's rule about its own author rather than an oversight.

    `WebSite` is the site's name and nothing else. Google reads it from the
    home page to show "engender" above a result instead of the bare domain,
    so the gateway at `/` carries it too.

    `WebApplication` rather than the wider `SoftwareApplication`, because
    `url` points at the web Journal. The four properties after `inLanguage`
    each have a sentence on the page behind them (search and AI discovery
    ticket 01): "Free" in the tagline, GPLv3 in the questions, "runs
    in a browser" in the acquisition section, the public source in the
    support section. Android is in `operatingSystem` since a channel there
    went live. No `applicationCategory`, because the
    page names none and the nearest one in the vocabulary is a health
    category this site does not claim. No screenshot: the tour's frames are
    invented data, and they live in the Guide now.

    It reaches the page through `{@html}` because Svelte compiles a `<script>`
    written in markup as the component's own script, which is why the language
    gateway builds its redirect as a string too. The escape is what makes that
    safe: nothing here comes from a visitor, but a `<` reaching the document
    as itself is how a string ends a script block early, so none does. The
    indentation stays, because this site's argument is that a reader can check
    it, and somebody checking reads this in view-source.

    With no locale this is the gateway's block, the site's name alone. */
export function structuredDataScript(locale?: Locale): string {
  const website = {
    '@type': 'WebSite',
    name: messages[locale ?? FALLBACK_LOCALE].pageTitle,
    url: `${SITE_ORIGIN}/`,
    inLanguage: [...LOCALES],
  };
  const graph: object[] = [website];
  if (locale) {
    graph.push({
      '@type': 'WebApplication',
      name: messages[locale].pageTitle,
      url: JOURNAL_URL,
      description: messages[locale].meta.landing.description,
      inLanguage: [...LOCALES],
      operatingSystem: 'Web browser, Android',
      isAccessibleForFree: true,
      license: LICENSE_URL,
      sameAs: [SOURCE_URL],
    });
    /* The questions section, word for word, so a search engine or an
       assistant reads each answer as the answer to that question. */
    graph.push({
      '@type': 'FAQPage',
      mainEntity: messages[locale].questions.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    });
  }
  const data = { '@context': 'https://schema.org', '@graph': graph };
  const json = JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

/** A paragraph as the catalogue stores it. A plain string is a paragraph with
    nothing marked in it. The pair is a paragraph that opens with a bold lead,
    and `rest` carries its own separator verbatim: a space after `Entries.`, a
    comma after `If you forget the PIN`, a colon after `Osiem palet`. Splitting
    the separator out instead would put the renderer in charge of punctuation
    the copy already decided. */
export type Paragraph = string | { lead: string; rest: string };
