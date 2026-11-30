<script lang="ts">
  import PageShell from '$lib/PageShell.svelte';
  import Prose from '$lib/Prose.svelte';
  import FlagSun from '$lib/FlagSun.svelte';
  import StripeRule from '$lib/StripeRule.svelte';
  import Mark from '$lib/Mark.svelte';
  import { FLAGS } from '$lib/flags';
  import { flagCycle } from '$lib/flagCycle.svelte';
  import { APP_ICONS, inkOn, type AppIcon } from '$lib/appIcons';
  import CELL_SHOT_SIZES from '$lib/cellShots.json';
  import { JOURNAL_INSTALL_URL, JOURNAL_URL, RELEASES_URL, SOURCE_URL, messages, pathFor, type Locale } from '$lib/site';

  let { locale }: { locale: Locale } = $props();

  const m = $derived(messages[locale]);

  /* The eight screens are not a section of their own. They were a sideways
     strip of eight placeholder frames a reader had to scroll through before
     reaching anything the frames illustrated (Alicja's decision, 2026-08-27).
     Since ticket 10 seven of them follow the grid of what the app holds, so
     every claim is read before its picture, and Export stays in the group
     whose sentences it proves.

     Everything below keys on a group's `id`, never on its position. The first
     build of this section mapped frames by index while the two languages had
     different groups, and it disabled every frame on the Polish page and
     dropped eight approved captions with them.

     The ids live in the message catalogue beside each group. They are not copy
     and never render; they exist so a renderer can ask which group this is
     without reading a translated name. */
  /* Which mark each channel gets. Keyed on the channel's own name, which is
     the one thing about a channel that is not translated - F-Droid is F-Droid
     in both catalogues - and defaulting to nothing rather than to a wrong mark
     if a channel is ever added. $lib/Mark carries why these are the site's own
     marks and not the channels' logos. */
  const CHANNEL_MARKS: Record<string, string> = {
    'F-Droid': 'fdroid',
    Aurora: 'aurora',
    Obtainium: 'obtainium',
    'Google Play': 'play',
  };

  /* A channel is live once it has a URL here; until then it is status text. */
  const CHANNEL_URLS: Record<string, string> = {
    Obtainium: RELEASES_URL
  };

  /* By index into `m.tour`, whose order is ticket 02's: Home, An entry, The
     month, One day twice, Search, Six months of one scale, Milestones,
     Export, Voice. Voice was added last (ticket 10) so the indices before it
     held; it sits after the scale chart. All but Export illustrate what the grid holds, so they sit
     together after it (ticket 10); Export stays in the group whose sentences
     it proves. */
  const TOUR_FRAMES = [0, 1, 2, 3, 4, 5, 8, 6];
  const TOUR_SCREENS = ['home', 'entry', 'month', 'day', 'search', 'scale', 'milestones', 'export', 'voice'];
  /* A lazy crop can arrive after its card has been revealed, and painting it
     then would swap the empty panel for the picture in one frame. One that has
     not arrived by hydration waits transparent and fades in when it does;
     without scripting nothing is held back, and the picture shows as it loads.
     On the panel rather than the <img>: an action on an <img> makes Svelte
     render inline onload and onerror attributes, which this site's policy
     refuses. */
  function fadeInOnLoad(panel: HTMLElement) {
    const image = panel.querySelector('img');
    if (!image || image.complete) return;
    image.dataset.pending = '';
    const arrive = () => delete image.dataset.pending;
    image.addEventListener('load', arrive, { once: true });
    image.addEventListener('error', arrive, { once: true });
  }

  /* By index into `m.holds`: the icon the app gives each cell's area, and the
     crop of its screen that scripts/capture-landing-screens.mjs takes under
     that name. The cells show what each area looks like rather than only
     saying it (Alicja, 2026-11-30). */
  const CELLS: { icon: AppIcon; shot: keyof (typeof CELL_SHOT_SIZES)['en'] }[] = [
    { icon: 'calendar', shot: 'journal' },
    { icon: 'stats', shot: 'lookback' },
    { icon: 'pill', shot: 'hrt' },
    { icon: 'clipboard', shot: 'surgeries' },
    { icon: 'hanger', shot: 'tryouts' },
    { icon: 'summit', shot: 'eras' },
    { icon: 'waveform', shot: 'voice' },
    { icon: 'share', shot: 'summary' },
  ];
  /* The panel every crop sits in is the tallest crop's shape, across both
     languages, so a row of cells lines up whichever one is tallest. */
  const SHOT_PANEL = Math.max(
    ...Object.values(CELL_SHOT_SIZES).flatMap((sizes) => Object.values(sizes).map(([w, h]) => h / w)),
  );
  const GROUP_FRAMES: Record<string, number[]> = {
    keeping: [7],
  };

  /* The groups whose presentation is not a plain list of sentences. */
  const CAREFUL_GROUP = 'careful';
  const PALETTE_GROUP = 'looks';

  /* Where the privacy act interrupts the run: immediately before the careful
     group, in whichever position that group happens to occupy. Privacy used to
     be a single handoff paragraph two sections above eight placeholder frames,
     which gave the page's strongest claim its least room. It is a full act
     now, and putting it here is what lets "if you need to be careful" read
     straight after the threat model rather than from the middle of a feature
     list. Anchored to the group rather than to a number so it lands in the
     same place in both languages. */
  const split = $derived(
    (() => {
      const at = m.features.findIndex((group) => group.id === CAREFUL_GROUP);
      /* A catalogue with no careful group at all puts the whole run before the
         privacy act rather than losing half of it. */
      const cut = at === -1 ? m.features.length : at;
      return { before: m.features.slice(0, cut), after: m.features.slice(cut) };
    })(),
  );
</script>

<PageShell {locale} page="landing" title={m.pageTitle}>
  <!-- The splash. The definition leads and the claim answers it: a reader
       meets the word, completes the pun themselves, and only then is told what
       the app does (Alicja's decision, 2026-08-27). Nothing here explains the
       joke, which is the whole trick.

       The channel badges point at this page until each channel has an artifact
       behind it; flipping them live is redesign ticket 04's, reading the
       Journal repository's release state. -->
  <div class="splash">
    <div class="sun-well" aria-hidden="true">
      <!-- Sized in px and vw, never rem. A rem clamp scales with the root
           font size, so at 200% text this motif's *floor* doubled to 640px on
           a 390px screen and swallowed the whole nameplate - the contrast pass
           measured the definition at 1.20:1 against the flag's blue. A motif
           is a picture and its size is a fact about the viewport, not about
           the reader's text size. -->
      <FlagSun placement="corner" size="var(--splash-sun)" />
    </div>


    <div class="sheet">
      <!-- The name, then its definition directly under it as one block: the
           entry annotates the name rather than standing apart from it
           (Alicja's note, 2026-08-27). The tests read the site name off this
           element, so no text-transform: innerText reports the transformed
           casing. -->
      <!-- The site's name is the h1 and it is not drawn: the headword below
           says the word already, twice over would be a stutter, and Alicja
           asked for the small one at the top to go. It stays in the document
           because a landing page's h1 is its name, and the tests and the
           metadata read it here. -->
      <h1 class="vh">{m.pageTitle}</h1>

      <div class="nameplate enter" style:--enter={0}>
        <!-- The app's mark in line with its name, as a lockup (Alicja,
             2026-11-25). The same file the bar uses, so it cannot drift from
             the app's generated mark. Decorative: the headword says the name,
             and an image adds nothing to the innerText the tests read. The
             word has a span of its own so the contrast pass measures the word
             against the field, not against the mark's stripes. -->
        <p class="headword"><img class="lockup-mark" src="/mark.svg" alt="" aria-hidden="true" width="64" height="64" /><span>{m.hero.definition.headword}</span></p>
        <p class="grammar tnum">
          <em>{m.hero.definition.grammar}</em>&nbsp;{m.hero.definition.phonetics}
        </p>
        <p class="sense">{m.hero.definition.sense}</p>
      </div>

      <!-- Flush with the nameplate above it, not indented. The indent read as
           an accident rather than as a hierarchy (Alicja's note). -->
      <div class="claim">
        <p class="headline enter" style:--enter={1}>{m.hero.headline}</p>
        <p class="subheadline enter" style:--enter={2}>{m.hero.subheadline}</p>
        <p class="tagline enter" style:--enter={3}>{m.hero.tagline}</p>
      </div>

      <!-- The app's real home screen, in the column the motif used to have to
           itself, standing up out of the field's bottom edge. The splash's
           clip cuts it there, so it reads as a phone rising rather than a
           picture placed. Hidden from assistive tech: it is an illustration
           of the words beside it, and its own text is a screenshot's. -->
      <div class="screen enter" style:--enter={2} aria-hidden="true">
        <!-- Lazy so the theme that is not showing is never fetched. -->
        <img class="light" src="/splash/{locale}-home.webp" alt="" width="390" height="844" loading="lazy" />
        <img class="dark" src="/splash/{locale}-home-dark.webp" alt="" width="390" height="844" loading="lazy" />
      </div>
    </div>
  </div>

  <!-- Off the field and on the page. The app's own doors put the title on
       the field and everything a person operates underneath it, and the
       arithmetic says the same thing here: the action is painted in the live
       flag's accent and the field is the live flag's own band, and across the
       eight those two measure as little as 1.26:1 apart, so a button on the
       field would be a shape nobody could find. On the page it keeps the
       4.5:1 it was measured at. -->
  <div class="after-field">
    <div class="sheet">
      <div class="actions enter" style:--enter={4}>
        <!-- Every way of getting the app, as one set: the same shape, size and
             weight, so none reads as an afterthought (Alicja, 2026-11-25). The
             Journal in a browser leads and is the one in the live flag's
             accent; installing it as a web app comes next, then the Android
             channels, then the source. -->
        <ul class="ways">
          <li>
            <a class="way primary" href={JOURNAL_URL}>
              <Mark name="web" size="1.6em" />
              {m.startJournal}
            </a>
          </li>
          <li>
            <a class="way" href={JOURNAL_INSTALL_URL}>
              <Mark name="install" size="1.6em" />
              {m.installJournal}
            </a>
          </li>
          {#each m.channels as channel (channel.name)}
            {@const url = CHANNEL_URLS[channel.name]}
            <li>
              <!-- A channel with nothing behind it is greyed and is not a link. -->
              <svelte:element this={url ? 'a' : 'span'} class={['way', !url && 'soon']} href={url} rel={url && 'noopener'} title={url ? undefined : m.channelStatus}>
                {#if CHANNEL_MARKS[channel.name]}
                  <Mark name={CHANNEL_MARKS[channel.name]} size="1.6em" />
                {/if}
                {channel.name}
                {#if !url}<span class="unheard">{m.channelStatus}</span>{/if}
              </svelte:element>
            </li>
          {/each}
          <li>
            <a class="way" href={SOURCE_URL} rel="noopener">
              <Mark name="github" size="1.6em" />
              github
            </a>
          </li>
        </ul>
      </div>
      <!-- The whole argument before the first section heading (ticket 10):
           four short claims a reader takes in before scrolling on a desktop.
           Not headings, because they are not sections; the page's outline
           still starts at the overview. -->
      <ul class="promises cells">
        {#each m.promises as promise, index (promise.heading)}
          <!-- The hero's own entrance, continuing its stagger, rather than a
               scroll wipe: on a desktop the strip starts just above the fold,
               and a scrubbed wipe would sit there half uncovered until the
               reader scrolled (47% clipped at 1440x900). -->
          <li class="enter" style:--enter={5 + index}>
            <p class="cell-head">{promise.heading}</p>
            <p>{promise.body}</p>
          </li>
        {/each}
      </ul>
    </div>
  </div>

  <section class="overview">
    <div class="section-head reveal">
      <h2>{m.sectionOverview}</h2>
      <StripeRule />
    </div>
    <div class="overview-copy">
      <div class="lede"><Prose paragraphs={m.overview.slice(0, 1)} reveal /></div>
      <Prose paragraphs={m.overview.slice(1)} reveal />
    </div>
  </section>

  <section class="features">
    <div class="features-head">
      <div class="section-head reveal">
        <h2>{m.sectionFeatures}</h2>
        <StripeRule />
      </div>
    </div>
    <!-- What a reader came looking for, in the order Alicja gave (ticket
         10), rather than the app's own information architecture. -->
    <ul class="holds cells" style:--shot-panel={1 / SHOT_PANEL}>
      {#each m.holds as hold, index (hold.heading)}
        {@const fill = flagCycle.flag.stripes[index % flagCycle.flag.stripes.length]}
        {@const [shotWidth, shotHeight] = CELL_SHOT_SIZES[locale][CELLS[index].shot]}
        <li class="wipe" style:--reveal-index={index}>
          <!-- The block the app's More hub sets a row's icon on: a stripe of
               the live flag, a different one along the row the way the
               frames below take theirs, with the glyph in whichever ink
               holds on it. -->
          <div class="cell-title">
            <span
              class="cell-icon"
              style:--cell-fill={fill}
              style:--cell-ink={inkOn(fill)}
              style:--cell-delay="{index * 130}ms"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                {@html APP_ICONS[CELLS[index].icon]}
              </svg>
            </span>
            <h3 class="cell-head">{hold.heading}</h3>
          </div>
          <div class="cell-shot" use:fadeInOnLoad>
            <img
              src="/screens/{locale}-cell-{CELLS[index].shot}.webp"
              alt={hold.alt}
              width={shotWidth}
              height={shotHeight}
              loading="lazy"
            />
          </div>
          <p>{hold.body}</p>
        </li>
      {/each}
    </ul>
    <div class="tour">
      <!-- The heading alone since ticket 10: Alicja cut the invented-data
           notice that used to sit under it. -->
      <div class="screens-note reveal">
        <h3>{m.sectionTour}</h3>
      </div>
      {@render frames(TOUR_FRAMES, 4)}
    </div>
    <p class="also reveal">{m.holdsAlso}</p>

    <div class="feature-groups">
      {#each split.before as group (group.id)}
        {@render featureGroup(group)}
      {/each}
    </div>
  </section>

  <!-- The privacy act. The page's most serious claim gets the page's most
       committed colour: a full-bleed field of one flat ink with the words
       knocked out of it. The field colours are theme-independent by design
       (base.css), so this block is the same blue in either theme. -->
  <section class="privacy field field-blue">
    <div class="field-inner">
      <div class="section-head reveal">
        <h2>{m.sectionPrivacy}</h2>
        <StripeRule />
      </div>
      <div class="privacy-copy">
        <div class="lede"><Prose paragraphs={m.privacyHandoff.slice(0, 1)} reveal /></div>
        <div class="privacy-rest reveal">
          <Prose paragraphs={m.privacyHandoff.slice(1)} />
          <p class="more-line">
            <a class="more" href={pathFor(locale, 'privacy')}>{m.privacyPage.title}</a>
          </p>
        </div>
      </div>
    </div>
  </section>

  <section class="features features-tail">
    <div class="feature-groups">
      {#each split.after as group (group.id)}
        {@render featureGroup(group)}
      {/each}
    </div>
  </section>

  <section class="acquisition-wrap">
    <div class="acquisition">
      <div class="acquisition-head">
        <div class="section-head reveal">
          <h2>{m.sectionAcquisition}</h2>
          <StripeRule />
        </div>
        <p class="reveal">{m.acquisitionIntro}</p>
      </div>

      <!-- The primary action, again at the moment a reader has just finished
           deciding: a plain link, in this tab, to the URL and nothing appended
           to it. What may not ride along with it is on JOURNAL_URL in
           $lib/site. -->
      <p class="acquisition-action reveal"><a class="cta" href={JOURNAL_URL}>{m.startJournal}</a></p>

      <p class="android reveal">{m.acquisitionAndroid}</p>

      <!-- The three that do not report an install to Google first, alphabetical
           among themselves, and Google Play last. Unlike the splash's badges,
           these carry the notes and the honest status, and a channel here
           becomes a link only when it has an artifact behind it (Journal
           ticket 18). -->
      <ul class="channels">
        {#each m.channels as channel, index (channel.name)}
          <li class={['wipe', !CHANNEL_URLS[channel.name] && 'soon']} style:--reveal-index={index}>
            <div class="channel-head">
              <strong>
                {#if CHANNEL_MARKS[channel.name]}
                  <Mark name={CHANNEL_MARKS[channel.name]} size="1.3em" />
                {/if}
                {#if CHANNEL_URLS[channel.name]}
                  <a href={CHANNEL_URLS[channel.name]} rel="noopener">{channel.name}</a>
                {:else}
                  {channel.name}
                {/if}
              </strong>
              <span class="status">{CHANNEL_URLS[channel.name] ? m.channelReleased : m.channelStatus}</span>
            </div>
            <p>{channel.note}</p>
          </li>
        {/each}
      </ul>

      <!-- How to tell this app from a copy. Two certificates because Play
           re-signs with its own key; content/en/landing.md says why the
           fingerprints are spelled out here rather than linked. -->
      <div class="signature reveal">
        <dl>
          {#each m.signatures as signature (signature.sha256)}
            <dt>{signature.source}</dt>
            <dd><code>{signature.sha256}</code></dd>
          {/each}
        </dl>
      </div>
    </div>
  </section>

  <!-- The questions a reader asks before trying the app, each answered in
       its first words, which is the sentence a search result or an assistant
       quotes. A heading per question so both can find it. -->
  <section class="questions-section">
    <div class="section-head reveal">
      <h2>{m.sectionQuestions}</h2>
      <StripeRule />
    </div>
    <div class="questions">
      {#each m.questions as item, index (item.question)}
        <div class="question reveal" style:--reveal-index={index}>
          <h3>{item.question}</h3>
          <p>{item.answer}</p>
        </div>
      {/each}
    </div>
  </section>

  <section class="support-section">
    <div class="section-head reveal">
      <h2>{m.sectionSupport}</h2>
      <StripeRule />
    </div>
    <div class="support reveal">
      <Prose paragraphs={m.support} reveal />
    </div>
  </section>
</PageShell>

{#snippet frames(screens: number[], across: number)}
  <ol class="frames" style:--across={across}>
    {#each screens as screen, at (screen)}
      <li class="wipe" style:--reveal-index={screen}>
        <!-- Shaped like the phone the screenshot will be of, and edged in
             the live flag. The motif used to fill it, which read as
             abstract art rather than as a place a picture goes; then each
             frame was pinned to a flag of its own, which made the strip a
             chart of all eight while everything else on the page was
             showing one. They move together now (Alicja's note,
             2026-08-28), so the frames belong to the same moment as the
             motif and the rules. -->
        <!-- A different stripe of the live flag each, so a row of frames
             is several of the flag's colours rather than copies of one,
             and each lands a little after the one before it (Alicja's note,
             2026-08-28). Modulo the stripe count, so a three-stripe flag
             repeats rather than leaving a frame with no colour. -->
        <div
          class="frame"
          style:--frame-ink={flagCycle.flag.stripes[at % flagCycle.flag.stripes.length]}
          style:--frame-delay="{at * 130}ms"
        >
          <img
            src="/screens/{locale}-{TOUR_SCREENS[screen]}.webp"
            alt={m.tour[screen].alt}
            width="864"
            height="1536"
            loading="lazy"
          />
        </div>
        <h4>{m.tour[screen].screen}</h4>
        <p>{m.tour[screen].caption}</p>
      </li>
    {/each}
  </ol>
{/snippet}

{#snippet featureGroup(group: (typeof messages)['en']['features'][number])}
  <article
    class="group"
    class:careful={group.id === CAREFUL_GROUP}
    class:palettes={group.id === PALETTE_GROUP}
  >
    <div class="group-head reveal">
      <h3>{group.group}</h3>
      <StripeRule />
    </div>

    {#if GROUP_FRAMES[group.id]}
      {@render frames(GROUP_FRAMES[group.id], GROUP_FRAMES[group.id].length)}
    {/if}

    {#if group.id === PALETTE_GROUP}
      <!-- The one group the page can prove instead of assert: the sun and the
           strip cycle the sixteen flags in step, and the swatch currently inking
           the page lifts. Deliberately not interactive - a pointer-only
           control is unreachable by keyboard, and giving sixteen swatches real
           accessible names would mean sixteen new strings in the message
           catalogue, which is a copy change this ticket does not own. The whole
           block is aria-hidden because every one of the sixteen names is already
           in the paragraph beside it. -->
      <div class="palette-demo" aria-hidden="true">
        <div class="palette-sun">
          <FlagSun placement="inline" size="min(11rem, 40vw)" />
        </div>
        <ul class="swatches">
          {#each FLAGS as flag, flagIndex (flag.id)}
            <li>
              <span class="swatch" class:active={flagCycle.activeIndex === flagIndex}>
                {#each flag.stripes as stripe, stripeIndex (stripeIndex)}
                  <i style:background={stripe}></i>
                {/each}
              </span>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <div class="entries">
      <!-- Rendered here rather than through Prose because this layout needs to
           know which paragraph is a group's plain intro, and Prose
           deliberately does not distinguish. The rendering of each paragraph is
           Prose's, character for character: `rest` carries its own
           separator. -->
      {#each group.paragraphs as paragraph, entry (entry)}
        {#if typeof paragraph === 'string'}
          <p class="plain reveal" style:--reveal-index={entry}>{paragraph}</p>
        {:else}
          <p class="reveal" style:--reveal-index={entry}>
            <strong>{paragraph.lead}</strong>{paragraph.rest}
          </p>
        {/if}
      {/each}
    </div>
  </article>
{/snippet}

<style>
  /* ---- Shared ---------------------------------------------------------- */

  .overview,
  .features,
  .acquisition-wrap,
  .questions-section,
  .support-section,
  .field-inner,
  .sheet {
    width: min(100%, 74rem);
    margin-inline: auto;
    padding-inline: clamp(1rem, 5vw, 4rem);
  }

  /* Weight and tracking come from base.css, where every heading on the site
     takes the app's display weight of 800 at --display-track. */
  h2 {
    font-size: clamp(2rem, 4.6vw, 4rem);
    line-height: 0.98;
    margin: 0;
  }

  /* `align-content: start` is load-bearing. These heads sit in grids whose
     rows stretch, so without it the rule sank to the bottom of whatever the
     tallest column in the section was and ended up hundreds of pixels below the
     heading it belongs to (Alicja's note, 2026-08-28). */
  .section-head {
    display: grid;
    align-content: start;
    gap: 0.75rem;
    margin-bottom: clamp(1.75rem, 5vh, 3rem);
  }

  /* The body face, not the display one. The app's rule 2: the display face is
     for a screen's structure and content is set in the body face, always - and
     a lede is content. It keeps its size, so it is still the loudest sentence
     in its act; what carries it now is Nunito at the app's --weight-medium,
     which is also the app's answer for secondary text that has to hold its own
     against a heading at 800. */
  .lede :global(p) {
    color: var(--text);
    font-size: clamp(1.25rem, 2.2vw, 1.8rem);
    font-weight: var(--weight-medium);
    line-height: 1.35;
    max-width: 34ch;
  }

  /* ---- Splash ---------------------------------------------------------- */

  /* The splash is the site's door, and a door opens on a field: one solid
     band of the live flag's own colour, full bleed, with the entry and the
     claim set on it and the sun drawn on its corner. That is the app's
     ADR-0075 taken at poster scale, and Alicja's instruction for this site
     was to treat the whole thing as a header (2026-09-22) rather than to put
     the headword alone on it the way a door does.

     The colour is a registered property, so it travels with the flag over the
     motif's own duration instead of switching: the header changes colour on
     the same clock as the sun drawn on it.

     One field per act is the site's rule, and this act's is this one. The
     action and the badges are underneath it on the page, which is where the
     app puts what a person operates too. */
  .splash {
    /* In px and vw, never rem. A rem clamp scales with the root font size, so
       at 200% text this motif's floor doubled and swallowed the nameplate - the
       contrast pass measured the definition at 1.20:1 against the flag's blue.
       A motif is a picture and its size is a fact about the viewport, not about
       the reader's text size. */
    --splash-sun: clamp(330px, 54vw, 660px);
    position: relative;
    background: var(--field-flag);
    color: var(--field-flag-ink);
    /* Clips the corner motif and the swirl. Only here: a clip at the body
       would hide a layout broken by long Polish strings from the test that
       looks for exactly that. */
    overflow: clip;
    padding-block: clamp(2.5rem, 8vh, 6rem) clamp(2.5rem, 6vh, 4.5rem);
  }

  /* Every line on the field is the full ink. The privacy field holds its
     secondary text back to 92% of its own foreground, and that cannot be done
     here: across the eight bands the same mix measures 4.38 on nonbinary and
     4.29 on genderfluid, both under the floor. So what separates a heading
     from the line under it here is size and weight, not tint. */
  .splash .grammar,
  .splash .sense,
  .splash .subheadline,
  .splash .tagline,
  .splash .headword,
  .splash .headline {
    color: inherit;
  }

  /* The running lines on the field are justified, and hyphenated by the
     page's own language so a phone-width line does not open gaps between
     words (Alicja, 2026-11-25). The headword and the headline stay ragged:
     display type stretched to the measure opens gaps a word wide. */
  .splash .grammar,
  .splash .sense,
  .splash .subheadline,
  .splash .tagline {
    text-align: justify;
    hyphens: auto;
  }

  /* No column of its own: the sheet inside it already establishes the page's
     one column, and stating it twice indented the action past the words it
     answers to. */
  .after-field {
    padding-block: clamp(2rem, 6vh, 3.5rem) clamp(4rem, 12vh, 9rem);
  }

  .sun-well {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  /* On a phone the motif stays in the window's corner, where it belongs - a
     band of its own put it in the middle of nowhere and it stopped reading as a
     corner at all (Alicja's note, 2026-08-28).

     What keeps text off it is not arithmetic about how wide a line might get:
     the sheet simply starts below the motif's reach. The motif is a circle
     centred on the corner, so its reach down the page is half its diameter, and
     --sun-size is in px and vw so that half is a fixed number whatever the
     reader's text size. */
  @media (max-width: 60rem) {
    .splash {
      --splash-sun: min(54vw, 270px);
    }

    .sheet {
      padding-top: calc(var(--splash-sun) / 2);
    }
  }


  /* One column on a phone, two once there is room. The second column holds no
     content: it is the space the motif is allowed to occupy, and capping the
     text to the first column is what guarantees no word is ever painted on the
     raw flag stripes. In rem that guarantee does not hold - at 200% text a
     44rem cap is wider than the window, so the entry spanned the whole sheet
     and the pixel pass measured the definition at 2.91:1 against the flag's
     blue. A fraction of the sheet cannot widen with the text. */
  .sheet {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  @media (min-width: 60rem) {
    .sheet {
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    }

    .nameplate,
    .claim {
      grid-column: 1;
    }
  }

  .nameplate {
    margin-bottom: clamp(2.5rem, 8vh, 5rem);
  }


  /* Set the way a printed entry is set: the headword alone on its line, then
     its grammar and pronunciation, then the sense. The first draft ran all of
     it as one line of text with the headword inline, and at that size the sense
     wrapped back under the headword and collided with its descenders. Three
     blocks with real space between them cannot do that at any text size.

     `line-height: 1` on the headword plus the gap below is why the collision is
     gone: the space is spacing rather than leading, so it does not scale into
     the gap between the sense's own lines. */
  /* Not a uniform gap. The pronunciation belongs to the headword's line in a
     printed entry and the sense follows it closely, so the two of them sit
     together and the pair sits well clear of the word above (Alicja's note,
     2026-08-28). */
  .nameplate {
    display: grid;
    justify-items: start;
    max-width: 40ch;
  }

  .headword {
    margin-bottom: clamp(0.7rem, 1.5vh, 1rem);
  }

  .grammar {
    margin-bottom: 0.35rem;
  }

  .headword {
    font-family: var(--font-display);
    /* The largest type on the page, and the reason the splash reads as a
       definition before it reads as a pitch. Under the craft floor's 6rem
       display ceiling. */
    font-size: clamp(2.75rem, 7.5vw, 5rem);
    font-weight: var(--weight-display);
    line-height: 1;
    /* One step tighter than --display-track, which is what the app does to a
       door's title at 48px and above. This is the one word on the site set
       larger than that. */
    letter-spacing: var(--display-track-tight);
    color: var(--text);
  }

  /* An entry's own furniture: the part of speech abbreviated the way a
     dictionary abbreviates it, then the pronunciation. */
  .grammar {
    font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
    letter-spacing: 0.01em;
    color: var(--text-2);
  }

  .grammar em {
    font-style: italic;
  }

  .sense {
    margin: 0;
    font-size: clamp(1.0625rem, 1.5vw, 1.25rem);
    line-height: 1.5;
    color: var(--text-2);
    max-width: 34ch;
  }

  .claim {
    max-width: 46rem;
  }

  .headline {
    margin: 0 0 1.25rem;
    font-family: var(--font-display);
    font-size: clamp(1.75rem, 4.4vw, 3.25rem);
    font-weight: var(--weight-display);
    line-height: 1.05;
    letter-spacing: var(--display-track);
    /* Flat --text, and specifically not the accent: the accent is spent on the
       one action and nowhere else, which is what makes the action findable
       without a word of urgency. */
    color: var(--text);
    max-width: 20ch;
    text-wrap: balance;
  }

  /* Nothing follows it on the field any more - the action moved to the page
     below - so the space it used to hold open for that is the field's own
     bottom padding now. */
  .tagline {
    margin: 1rem 0 0;
    font-size: clamp(1.0625rem, 1.6vw, 1.25rem);
    font-weight: var(--weight-bold);
  }

  .subheadline {
    margin: 0;
    font-size: clamp(1.0625rem, 1.6vw, 1.25rem);
    color: var(--text-2);
    max-width: 46ch;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.25rem 2rem;
  }

  .ways {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .way {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    /* Bigger than the target floor. Each carries a mark, which at the old
       badge scale was almost invisible (Alicja's note, 2026-08-28); the mark
       grew and the pill had to grow with it or the label would have been
       squeezed against it. */
    min-height: 3.25rem;
    padding: 0.7rem 1.25rem;
    /* A capsule, one or two words and a mark, which is the shape the app's
       --radius-pill is reserved for. */
    border-radius: var(--radius-pill);
    border: 1px solid var(--outline);
    background: var(--surface);
    font-size: 1rem;
    font-weight: var(--weight-medium);
    text-decoration: none;
    transition:
      border-color var(--dur-fast),
      background-color var(--dur-fast);
  }

  /* Grey by colour rather than by opacity, so the name stays readable. */
  .way.soon,
  .way.soon:hover {
    border-color: var(--hairline);
    background: transparent;
    color: var(--text-2);
    cursor: default;
    transform: none;
  }

  .unheard {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .channels strong a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
  }

  .channels li.soon strong {
    color: var(--text-2);
  }

  .way:hover {
    border-color: var(--accent-2);
    background: var(--surface-2);
  }

  /* The one in colour: the live flag's accent, as the action was. */
  .way.primary,
  .way.primary:hover {
    background: var(--flag-accent);
    border-color: transparent;
    color: var(--on-accent);
    font-weight: var(--weight-bold);
  }

  @media (prefers-reduced-motion: no-preference) {
    .way {
      transition:
        border-color var(--dur-fast),
        background-color var(--dur-fast),
        transform var(--dur-fast) var(--ease-out);
    }

    .way:hover {
      transform: translateY(-2px);
    }

    .way:active {
      transform: scale(0.97);
    }
  }

  .more {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
    font-weight: var(--weight-bold);
    font-size: 1.0625rem;
    text-decoration: none;
    border-bottom: 2px solid currentcolor;
    padding-bottom: 0.35rem;
    transition: opacity var(--dur-fast);
  }

  .more::after {
    content: ' \2192';
  }

  .more:hover {
    opacity: 0.75;
  }

  /* ---- Overview -------------------------------------------------------- */

  .overview {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.3fr);
    gap: clamp(2rem, 8vw, 7rem);
    align-items: start;
    padding-block: clamp(4rem, 12vh, 8rem);
  }

  .overview-copy :global(p) {
    max-width: 54ch;
    font-size: 1.0625rem;
  }

  .overview-copy .lede :global(p) {
    margin-bottom: 2rem;
  }

  /* ---- The ink field -------------------------------------------------- */

  .field {
    background: var(--field);
    color: var(--on-field);
    padding-block: clamp(4rem, 13vh, 9rem);
  }

  .field-blue {
    --field: var(--field-blue);
  }

  .field :global(p) {
    color: inherit;
  }

  .privacy-copy {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: clamp(2rem, 7vw, 6rem);
    align-items: start;
  }

  .privacy-copy .lede :global(p) {
    max-width: 26ch;
  }

  .privacy-rest :global(p) {
    max-width: 46ch;
    font-size: 1.0625rem;
    /* Held back from the field's own foreground rather than greyed, which the
       craft floor is explicit about. 92% and not less: at 86% this measured
       4.59:1 on the blue, which clears the floor and leaves the field no room
       to be darkened later. */
    color: color-mix(in srgb, var(--on-field) 92%, var(--field));
  }

  .more-line {
    margin-top: 1.75rem;
    margin-bottom: 0;
  }

  /* ---- Features ------------------------------------------------------- */

  .features {
    padding-block: clamp(4rem, 12vh, 8rem) clamp(3.5rem, 10vh, 6rem);
  }

  .features-tail {
    padding-block: clamp(4rem, 12vh, 8rem);
  }

  .features-head {
    margin-bottom: clamp(2.5rem, 7vh, 4.5rem);
  }

  /* The frames' heading, one level under the act's, because it introduces
     the pictures rather than a body of copy. */
  .screens-note {
    max-width: 46rem;
  }

  /* A content title: the body face at 750, not the display face, because it
     names a body of copy rather than an act. */
  .screens-note h3 {
    margin: 0;
    font-family: var(--font-body);
    font-size: 1.125rem;
    font-weight: var(--weight-bold);
    letter-spacing: normal;
  }

  .feature-groups {
    display: grid;
    gap: clamp(3.5rem, 10vh, 7rem);
  }

  /* Separated by a line, the way the app separates its surfaces. No cards: a
     feature is a sentence, and sentences do not need boxes drawn round them. */
  .group {
    margin: 0;
    padding-top: clamp(1.5rem, 3vh, 2.25rem);
    border-top: 1px solid var(--hairline);
  }

  /* No rule above the first group in a run: the act's own head is already the
     line between them, and two lines a heading apart read as an empty
     section. */
  .group:first-child {
    padding-top: 0;
    border-top: 0;
  }

  .group-head {
    display: grid;
    gap: 0.8rem;
    margin-bottom: clamp(1.5rem, 4vh, 2.5rem);
    max-width: 26rem;
  }

  .group h3 {
    margin: 0;
    font-size: clamp(1.5rem, 3vw, 2.4rem);
    line-height: 1.02;
  }

  /* Readability was the note that started this rebuild. The entries were
     0.96rem grey type in two fixed columns, which is a wall. They are body
     size now, in a measure that stays readable, with real space between them,
     and the second column only appears where there is room for two full
     measures rather than at a fixed breakpoint. */
  .entries {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
    gap: clamp(1.25rem, 3vh, 2rem) clamp(2rem, 5vw, 4rem);
  }

  .entries p {
    margin: 0;
    font-size: 1.0625rem;
    line-height: 1.6;
    color: var(--text-2);
    max-width: 48ch;
  }

  /* The lead stays inline: `rest` opens with its own separator, sometimes a
     comma, and a block lead would put a line break where the sentence needs
     none. With no boxes, weight and ink are the whole of the emphasis. */
  .entries p strong {
    color: var(--text);
    font-weight: var(--weight-bold);
  }

  /* A group's intro speaks for the group, not from beside it. */
  .entries p.plain {
    grid-column: 1 / -1;
    max-width: 56ch;
    font-size: clamp(1.125rem, 1.7vw, 1.35rem);
    font-weight: var(--weight-medium);
    line-height: 1.4;
    color: var(--text);
    margin-bottom: 0.5rem;
  }

  /* ---- The frames ----------------------------------------------------- */

  /* After the claims they illustrate, in a plain grid. No sideways strip and no
     pinned pan: the strip made a reader scroll horizontally through eight
     placeholders before meeting anything they explained. */
  .frames {
    display: grid;
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    gap: clamp(1rem, 2.5vw, 2rem);
    list-style: none;
    margin: 0 0 clamp(2rem, 5vh, 3rem);
    padding: 0;
    /* A frame is 9:16, so a column's width decides its height. One frame in a
       full-width grid was a placeholder two thirds of a window tall - the
       Keeping it group was a poster of an empty box. Capped at what four across
       would each get, so a group with one frame shows it at the same size as a
       group with four. */
    max-width: calc(var(--across) * 15rem + (var(--across) - 1) * 2rem);
  }

  .frame {
    position: relative;
    aspect-ratio: 9 / 16;
    /* The one radius on the site that is not 6px, and it survives the budget
       because a frame is a drawing of a device rather than a surface of this
       site's: a phone has a corner radius out in the world. */
    border-radius: 26px;
    border: 4px solid var(--frame-ink);
    transition: border-color var(--dur-motif) var(--ease-out) var(--frame-delay, 0ms);
    background: var(--surface-2);
    overflow: clip;
    margin-bottom: 1rem;
  }

  .frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* A content title, so the body face at 750 - the app's rule 2 again, and
     the same treatment a channel's name gets below. */
  .frames h4 {
    margin: 0 0 0.4rem;
    font-size: 1.125rem;
    font-weight: var(--weight-bold);
  }

  .frames p {
    margin: 0;
    font-size: 1rem;
    line-height: 1.55;
    color: var(--text-2);
  }

  /* ---- Cells: the promise strip and what it holds -------------------- */

  /* Cells held by one hairline each, not cards. The app's rule 4 has three
     treatments and a box of surface colour is none of them: a thing is flush
     on the page, a block of the flag's colour with a value on it, or ink. A
     cell is a sentence with a name in front of it, so it is flush, and what
     says where one ends and the next begins is the line above it. */
  .cells {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: clamp(1.75rem, 4vh, 2.5rem) clamp(1.5rem, 3vw, 2.5rem);
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .cells li {
    padding-top: clamp(1rem, 2vw, 1.5rem);
    border-top: 1px solid var(--hairline);
  }

  .cells p {
    margin: 0;
    font-size: 1.0625rem;
    line-height: 1.55;
    color: var(--text-2);
  }

  .cell-title {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.875rem;
  }

  /* The app's .kit-row-ico, at its 36px and 6px: a stripe of the flag with an
     edge, so a white stripe on the light page still has one. The colour change
     on a flag change travels the way a frame's edge does. The glyph's ink is
     its stroke rather than `color`, so the travel never holds up anything
     that sets the text colour. */
  .cell-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    box-sizing: border-box;
    border-radius: var(--r-block);
    border: 1px solid var(--outline);
    background: var(--cell-fill);
    transition: background-color var(--dur-motif) var(--ease-out) var(--cell-delay, 0ms);
  }

  .cell-icon svg {
    display: block;
    stroke: var(--cell-ink);
    transition: stroke var(--dur-motif) var(--ease-out) var(--cell-delay, 0ms);
  }

  /* Every crop sits in a panel of the same shape, the tallest crop's, filled
     with the app's own light paper so a shorter crop reads as the same screen
     with room around it rather than as a smaller picture. The crops are of the
     light app in either theme, so this is the app's colour, not a token of
     this site's. */
  .cell-shot {
    aspect-ratio: var(--shot-panel);
    margin-bottom: 1rem;
    border-radius: var(--r-block);
    border: 1px solid var(--outline);
    background: #f4f8fb;
    overflow: clip;
  }

  .cell-shot img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    transition: opacity var(--dur-motif) var(--ease-out);
  }

  /* Hidden at once, faded only on the way in: the transition belongs to the
     state the crop arrives in, not to the one it is held in. */
  .cell-shot img:global([data-pending]) {
    opacity: 0;
    transition: none;
  }

  /* A content title, so the body face at its bold weight, the same treatment
     a frame's caption title and a channel's name get. */
  .cells .cell-head {
    margin: 0;
    font-family: var(--font-body);
    font-size: 1.125rem;
    font-weight: var(--weight-bold);
    letter-spacing: normal;
    line-height: 1.3;
    color: var(--text);
  }

  /* Across the whole sheet, not in the text column: the after-field reuses the
     splash's two-column sheet, and in its first column four cells were a word
     or two wide. */
  .promises {
    grid-column: 1 / -1;
    margin-top: clamp(2.5rem, 6vh, 4rem);
  }

  .holds {
    margin-bottom: clamp(3.5rem, 10vh, 6rem);
  }

  .tour .screens-note {
    margin-bottom: clamp(1.75rem, 4vh, 2.5rem);
  }

  /* Full width, level with the four frames above it (Alicja, 2026-11-29). */
  .also {
    margin: 0 0 clamp(3.5rem, 10vh, 7rem);
    font-size: 1.0625rem;
    line-height: 1.6;
    color: var(--text-2);
  }

  /* ---- The careful notice --------------------------------------------- */

  /* The notice, flush. The app's is "text on the page between two hairlines,
     like a list" (rule 4), after Alicja read a filled one as too loud; this
     one was a box of --surface-2 with a 20px corner, which is the same idea
     one step further into the world that ticket 08 leaves. */
  .careful .entries p.plain {
    /* The two rules span the whole act, the way a list's do; the sentence
       between them keeps its 56ch measure by giving the width back as
       padding rather than by capping the box, which would have pulled the
       lines in with it. */
    max-width: none;
    padding: clamp(1rem, 2vw, 1.5rem) max(0px, calc(100% - 56ch)) clamp(1rem, 2vw, 1.5rem) 0;
    border-top: 1px solid var(--hairline);
    border-bottom: 1px solid var(--hairline);
    margin-bottom: 1rem;
  }

  /* ---- The palette demonstration -------------------------------------- */

  .palette-demo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: clamp(1.25rem, 3vw, 2.5rem);
    margin-bottom: clamp(1.75rem, 4vh, 2.5rem);
  }

  .palette-sun {
    position: relative;
    flex: none;
  }

  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .swatch {
    display: flex;
    width: 2.5rem;
    height: 3.25rem;
    overflow: clip;
    border-radius: var(--r-block);
    border: 1px solid var(--outline);
    transition:
      transform var(--dur-med) var(--ease-out),
      border-color var(--dur-fast);
  }

  .swatch i {
    flex: 1;
  }

  .swatch.active {
    border-color: var(--text);
  }

  @media (prefers-reduced-motion: no-preference) {
    .swatch.active {
      transform: translateY(-4px);
    }
  }

  /* ---- Acquisition ---------------------------------------------------- */

  .acquisition-wrap {
    padding-block: clamp(4rem, 12vh, 8rem);
  }

  .acquisition {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 1.5rem;
  }

  .acquisition-head {
    grid-column: 1 / 8;
  }

  .acquisition-head p {
    max-width: 46ch;
    font-size: 1.0625rem;
    color: var(--text-2);
    margin-top: 1.5rem;
  }

  .acquisition-action {
    grid-column: 9 / 13;
    align-self: start;
    justify-self: end;
    margin: 0;
  }

  .android,
  .channels,
  .signature {
    grid-column: 1 / -1;
  }

  .android {
    margin-top: clamp(2rem, 6vh, 3.5rem);
    font-size: 1.0625rem;
    color: var(--text-2);
    max-width: 60ch;
  }

  /* A channel is a discrete thing a person picks between, so unlike a feature
     it does get a container - but the container is a rule, not a box. */
  .channels {
    display: grid;
    grid-template-columns: repeat(2, minmax(min(19rem, 100%), 1fr));
    gap: 0;
    list-style: none;
    margin: clamp(1.5rem, 4vh, 2.5rem) 0 0;
    padding: 0;
    /* A list between two hairlines with a hairline between its rows, which is
       the app's own flush list. */
    border-top: 1px solid var(--hairline);
  }

  .channels li {
    min-height: 10rem;
    padding: 1.5rem;
    border-bottom: 1px solid var(--hairline);
  }

  .channels li:nth-child(odd) {
    border-right: 1px solid var(--hairline);
  }

  .channel-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.6rem;
  }

  .channels strong {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.125rem;
    font-weight: var(--weight-bold);
  }

  .channels p {
    color: var(--text-2);
    font-size: 1rem;
    margin: 0.6rem 0 0;
    max-width: 44ch;
  }

  .signature {
    margin-top: clamp(2rem, 6vh, 3.5rem);
    max-width: 60ch;
    color: var(--text-2);
    font-size: 1rem;
  }

  .signature dl {
    margin: 0.9rem 0;
  }

  .signature dt {
    color: var(--text);
    font-weight: var(--weight-bold);
  }

  .signature dd {
    margin: 0.2rem 0 0.8rem;
  }

  /* 64 hex digits have no break opportunity, so without this they push the
     page wider than a phone. */
  .signature code {
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  /* ---- Questions ------------------------------------------------------ */

  .questions {
    display: grid;
    gap: clamp(1.5rem, 4vh, 2.25rem);
  }

  /* The body face, as in .screens-note h3: a question is read, not
     scanned, and the display face's tracking runs words together at this
     size. */
  .question h3 {
    margin: 0 0 0.375rem;
    font-family: var(--font-body);
    font-size: clamp(1.125rem, 1.8vw, 1.375rem);
    font-weight: var(--weight-bold);
    letter-spacing: normal;
  }

  .question p {
    margin: 0;
  }

  /* ---- Support -------------------------------------------------------- */

  .questions-section,
  .support-section {
    display: grid;
    grid-template-columns: minmax(0, 0.6fr) minmax(0, 1.4fr);
    gap: clamp(2rem, 8vw, 7rem);
    padding-block: clamp(5rem, 14vh, 9rem);
  }

  /* The questions share the support section's grid and measure, so the two
     reference sections before the footer read as one register. The bottom
     padding goes to "Who made this", which opens with its own. */
  .questions-section {
    padding-bottom: 0;
  }

  /* The heading stays on one line: the column grows to fit it. */
  .support-section {
    grid-template-columns: minmax(max-content, 0.6fr) minmax(0, 1.4fr);
  }

  .support-section h2 {
    white-space: nowrap;
  }

  .question p,
  .support :global(p) {
    max-width: 52ch;
    font-size: clamp(1.0625rem, 1.6vw, 1.25rem);
  }

  /* ---- Wide ----------------------------------------------------------- */


  /* ---- Narrow --------------------------------------------------------- */

  /* 63.99 so that 1024px itself still gets four across. */
  @media (max-width: 63.99rem) {
    .cells {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 60rem) {
    .overview,
    .privacy-copy,
    .questions-section,
    .support-section {
      grid-template-columns: minmax(0, 1fr);
    }

    /* Four frames in a row is unreadable on a phone; two is the most that
       leaves a caption a measure. A single frame stays single. */
    .frames {
      grid-template-columns: repeat(min(var(--across), 2), minmax(0, 1fr));
    }

    .acquisition-head {
      grid-column: 1 / 10;
    }

    .acquisition-action {
      grid-column: 10 / 13;
    }
  }

  @media (max-width: 48rem) {
    .cells,
    .frames {
      grid-template-columns: minmax(0, 1fr);
    }

    /* One cell to a row has no row to line up with, so a crop takes its own
       height instead of padding out to the tallest one's. */
    .cell-shot {
      aspect-ratio: auto;
    }

    .cell-shot img {
      height: auto;
    }

    /* Seven frames one above another would be a wall of empty phones, so the
       tour keeps two across; a group's single frame stays single. */
    .tour .frames {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .acquisition {
      display: block;
    }

    .acquisition-action {
      margin-top: 1.5rem;
    }

    .channels {
      grid-template-columns: minmax(0, 1fr);
    }

    .channels li:nth-child(odd) {
      border-right: 0;
    }
  }

  /* In em, so the mark keeps the headword's size at any text size: a little
     under the cap-to-descender height, sitting on the baseline. */
  .lockup-mark {
    width: 0.82em;
    height: 0.82em;
    margin-right: 0.16em;
    vertical-align: -0.04em;
  }

  /* The bottom margin pulls the phone past the splash's own bottom padding and
     another 9rem beyond it, which is the part the clip cuts away. The frame is
     the screenshot's own bezel: the splash copies in static/splash/ have the
     corners outside it cut to transparent and the scrollbar gutter closed,
     so nothing is drawn around it here. */
  .screen {
    margin-top: 2.5rem;
    margin-bottom: calc(-1 * clamp(2.5rem, 6vh, 4.5rem) - 9rem);
    justify-self: center;
    width: min(62vw, 240px);
  }

  .screen img {
    display: block;
    width: 100%;
    height: auto;
  }

  /* The same cascade as the theme itself in base.css: the system decides
     unless data-theme says otherwise, so it holds without scripting. */
  .screen .dark {
    display: none;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .screen .light {
      display: none;
    }

    :global(:root:not([data-theme='light'])) .screen .dark {
      display: block;
    }
  }

  :global(:root[data-theme='dark']) .screen .light {
    display: none;
  }

  :global(:root[data-theme='dark']) .screen .dark {
    display: block;
  }

  /* On a wide window it takes the second column, over the motif - it is a
     picture, so the rule that keeps text off the stripes does not bind it -
     and sits toward the column's far edge rather than its middle. */
  @media (min-width: 60rem) {
    .screen {
      grid-column: 2;
      grid-row: 1 / span 2;
      align-self: end;
      justify-self: end;
      width: clamp(240px, 22vw, 300px);
      margin-top: 0;
      position: relative;
      z-index: 1;
    }
  }
</style>
