<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import ThemeControl from '$lib/ThemeControl.svelte';
  import FlagRail from '$lib/FlagRail.svelte';
  import Mark from '$lib/Mark.svelte';

  import { flagCycle, toggleCycle } from '$lib/flagCycle.svelte';
  import { startReveals } from '$lib/reveal';
  import {
    LANGUAGE_KEY,
    LOCALES,
    SITE_ORIGIN,
    SOURCE_URL,
    UNLISTED_PAGES,
    defaultPathFor,
    localesOf,
    messages,
    metaDescriptionFor,
    pathFor,
    socialTags,
    structuredDataScript,
    type Locale,
    type Page,
  } from '$lib/site';

  let {
    locale,
    page,
    title,
    children,
  }: { locale: Locale; page: Page; title: string; children: Snippet } = $props();

  const m = $derived(messages[locale]);
  const canonical = $derived(SITE_ORIGIN + pathFor(locale, page));
  const description = $derived(metaDescriptionFor(locale, page));
  /* A page in one language has no alternates and no language control: the
     other language's link would be a 404. */
  const translated = $derived(localesOf(page).length > 1);
  const listed = $derived(!UNLISTED_PAGES.includes(page));

  /* The scroll reveals for browsers that cannot scrub them in CSS. It decides
     for itself whether there is anything to do, and returns the teardown.
     onMount rather than $effect because it reads the laid-out page once and
     has nothing to re-run for. One frame later so section offsets are taken
     from the settled layout and not from a pre-font first pass. */
  onMount(() => {
    let stop = () => {};
    const frame = requestAnimationFrame(() => {
      stop = startReveals();
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  });

  /* The action wears the live flag's own accent. Both themes' values are
     published and base.css picks between them, rather than this reading the
     theme: the theme can change without the flag changing, and an effect that
     had to watch both would be watching something that is only in the cascade.

     On the document rather than on the button, because both pages have chrome
     that reads them and the root is the one place they can be read from
     everywhere. */
  $effect(() => {
    const { light, dark } = flagCycle.flag.accent;
    const root = document.documentElement;
    root.style.setProperty('--flag-accent-light', light);
    root.style.setProperty('--flag-accent-dark', dark);
  });

  /* Only a person choosing a language is remembered, which is why this is on
     the click and not on the page. Opening somebody else's link to /en/ is not
     a decision to stop reading Polish, and it must not overwrite one. Without
     scripting the link still switches language; only the memory is lost. */
  function remember(chosen: Locale) {
    try {
      localStorage.setItem(LANGUAGE_KEY, chosen);
    } catch {
      /* storage unavailable, this choice simply is not remembered */
    }
  }

  /* A link into this same page scrolls there smoothly, and nothing else
     does: see `data-scroll` in base.css. Caught on the way down, before the
     router or the browser acts on the click. `scrollend` never fires when the
     target is already where it should be, hence the timer. */
  function smoothInPageLink(event: MouseEvent) {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href*="#"]');
    if (!link || link.pathname !== location.pathname || link.origin !== location.origin) return;
    const root = document.documentElement;
    root.dataset.scroll = 'smooth';
    let timer: ReturnType<typeof setTimeout>;
    const done = () => {
      clearTimeout(timer);
      document.removeEventListener('scrollend', done);
      delete root.dataset.scroll;
    };
    timer = setTimeout(done, 1500);
    document.addEventListener('scrollend', done);
  }
</script>

<svelte:document onclickcapture={smoothInPageLink} />

<svelte:head>
  <!-- The title is the page's name, followed on every page but the landing
       by the product's name. It never says what kind of app this is (spec
       story 37): a title lands in history, tabs and bookmarks the reader did
       not choose. The description below carries the search words instead,
       because no browser puts a description in a history entry.

       The product's name after the page's own is Alicja's call of 2026-11-18
       (search and AI discovery ticket 01). A search result or a chatbot
       cannot place "Health and body" alone, and the history entry already
       stores the name in its URL. -->
  <title>{page === 'landing' ? title : `${title} · ${m.pageTitle}`}</title>
  <meta name="description" content={description} />

  <link rel="canonical" href={canonical} />
  <!-- The same page as markdown, for assistants that fetch a page to answer
       a question: about a fifth of the bytes and none of the motif.
       scripts/markdown-copies.mjs writes it from this page's built HTML. -->
  {#if listed}
    <link rel="alternate" type="text/markdown" href={`${canonical}index.md`} />
  {/if}
  {#if translated}
    {#each LOCALES as alternate (alternate)}
      <link rel="alternate" hreflang={alternate} href={SITE_ORIGIN + pathFor(alternate, page)} />
    {/each}
    <!-- `defaultPathFor` explains why this is the English page rather than a
         language gateway for every page: `/` asks a browser what it reads and
         sends it on, and what it detects is a language, not a page. Ticket 07
         revisited that and kept it. A per-page gateway would be a second
         redirect for every page the site grows, and pointing a reader who
         asked for the privacy page at `/` would answer them with the landing
         page in a language they never picked. -->
    <link rel="alternate" hreflang="x-default" href={SITE_ORIGIN + defaultPathFor(page)} />
  {/if}

  {#each Object.entries(socialTags({ locale, url: canonical, title, description, translated })) as [property, content] (property)}
    <meta {property} {content} />
  {/each}
  <!-- The one tag outside the Open Graph vocabulary, and it asks for a
       layout rather than naming anybody: Twitter reads the og: tags above
       for the words and the picture, and this says which of its two card
       shapes to build. There is no site or creator handle here, because the
       project has no account anywhere to name. -->
  <meta name="twitter:card" content="summary_large_image" />

  <!-- Structured data goes where the page describes the app, and only there.
       The privacy page describes what the app does not do, which is not a
       software listing; a breadcrumb would be markup for a trail this site
       does not show a visitor. `structuredDataScript` carries the rest of the
       reasoning, including what the vocabulary offers that this page will
       not claim. -->
  {#if page === 'landing'}
    {@html structuredDataScript(locale)}
  {/if}
</svelte:head>

<!-- No page-wide ground layer any more. Ticket 09's aurora was a fixed wash
     of drifting blobs behind everything, which is why every block of text on
     the site needed a blurred veil of --bg between it and the glow. The flag
     sun replaces it: a motif with edges, placed by the page that wants it
     (the splash's corner, the privacy page's masthead), clipped by its own
     container, and never behind running text. So the veil is gone too, and
     the contrast numbers are the palette's own again rather than something
     measured through a scrim. -->

<!-- The flag standing on end down the left margin, filling as the page is
     read: a reading-progress rail that is also the trans flag. On both pages,
     because a rail that appeared on one of them would read as a fault on the
     other. -->
<FlagRail />

<main id="content">
  {@render children()}
</main>

<!-- The site's chrome, at the foot of the window and fixed there (Alicja's
     decision, 2026-08-28). It replaces a sticky header, and the reasoning is in
     base.css: the controls are things a reader reaches for after they have read
     something, and a header spent the top of every viewport on them - the most
     valuable band on a page whose first screen is a dictionary entry.

     In the document after `main`, which is also the order somebody tabbing
     through the page should meet it. -->
<footer class="bar">
  <!-- The mark and the site's name, on every page. On any page that is not
       the landing page it is also the way back, which is why it says the
       site's name rather than a word like "back": it says where it goes and
       needs no translation of its own. On the landing page it is not a link,
       because a link to the page you are on is furniture, but it is still
       drawn - a site with no mark anywhere on its first screen is what this
       looked like for one round.

       An <img> rather than inline SVG, so the file this site serves and the
       file the app generates are the same bytes and cannot drift. The mark is
       its own drawing in fixed colours, it is aria-hidden because the name
       beside it already says what it says, and nothing animates it. -->
  <svelte:element
    this={page === 'landing' ? 'span' : 'a'}
    class="brand"
    href={page === 'landing' ? undefined : pathFor(locale)}
  >
    <img class="brand-mark" src="/mark.svg" alt="" aria-hidden="true" width="28" height="28" />
    <span class="brand-name">{m.pageTitle}</span>
  </svelte:element>

  <a class="bar-link" href={pathFor(locale, 'guide-getting-started')}>{m.footer.guide}</a>
  <a class="bar-link source-link" href={SOURCE_URL} rel="noopener">
    <Mark name="github" size="1.05em" />
    <span class="source-word">github</span>
  </a>

  <span class="bar-rights">{m.footer.rights}</span>

  <span class="bar-spacer" aria-hidden="true"></span>

  {#if translated}
    <nav class="control language-control" aria-label={m.languageLabel} data-locale={locale}>
      <div class="switch" role="group" aria-label={m.languageLabel}>
        {#each LOCALES as option (option)}
          <!-- The other language of this page, not of the site: somebody halfway
               down the privacy page who switches language wants the privacy page.

               data-sveltekit-reload because each language is its own document:
               the language of a page is in its `<html lang>`, written when the
               file was generated, and a client-side navigation would swap the
               text while leaving that attribute - and so a screen reader's
               pronunciation - on the language the person just left. -->
          <a
            class="switch-option"
            href={pathFor(option, page)}
            hreflang={option}
            lang={option}
            data-sveltekit-reload
            aria-current={option === locale ? 'page' : undefined}
            onclick={() => remember(option)}
          >
            <span class="option-word">{messages[option].languageName}</span>
            <span class="option-code" data-code={option.toUpperCase()} aria-hidden="true"></span>
          </a>
        {/each}
        <span class="switch-thumb" aria-hidden="true"></span>
      </div>
    </nav>
  {/if}

  <ThemeControl {locale} />

  <!-- The flags change every five seconds for as long as the page is open, so
       a reader has to be able to stop them (WCAG 2.2.2). Here rather than on
       the splash, because the section rules change with them all the way
       down. -->
  <div class="control">
    <button type="button" class="cycle-button" aria-label={flagCycle.paused ? m.flagsPlay : m.flagsPause} onclick={toggleCycle}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
        {#if flagCycle.paused}
          <path d="M8 5v14l11-7z" />
        {:else}
          <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
        {/if}
      </svg>
    </button>
  </div>
</footer>
