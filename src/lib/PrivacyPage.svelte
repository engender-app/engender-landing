<script lang="ts">
  import PageShell from '$lib/PageShell.svelte';
  import FlagSun from '$lib/FlagSun.svelte';
  import StripeRule from '$lib/StripeRule.svelte';
  import { messages, pathFor, type Locale } from '$lib/site';

  let { locale }: { locale: Locale } = $props();

  const privacy = $derived(messages[locale].privacyPage);

  /* The policy is plain text in the catalogue, so its addresses are found
     here. A full stop or comma after one belongs to the sentence. */
  const ADDRESS = /(https:\/\/[^\s()]*[^\s().,]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;
  const linked = (text: string) =>
    text.split(ADDRESS).map((part, index) => ({
      text: part,
      href: index % 2 ? (part.startsWith('https:') ? part : `mailto:${part}`) : undefined,
    }));
</script>

<!-- The copy here is `content/*/privacy.md`'s, through the message catalogue,
     and this component decides none of it. tests/site.test.mjs checks that what
     this page says about encryption at rest matches what the copy files
     actually claim, so a change of claim is a copy ticket's job and it fails
     here rather than shipping quietly. -->
<PageShell {locale} page="privacy" title={privacy.title}>
  <div class="masthead">
    <div class="sun-well" aria-hidden="true">
      <!-- Quieter than the landing page's, and smaller. It is the same motif
           doing the same cycle: this is still the same site, and a reader who
           followed the link from the landing page should not arrive somewhere
           that looks unrelated.

           Sized in px and vw rather than rem, for the reason written out on
           the landing page's: a rem clamp scales with the reader's text size,
           so the motif grows precisely when there is least room for it. -->
      <FlagSun placement="corner" size="clamp(150px, 26vw, 340px)" />
    </div>
    <div class="masthead-inner">
      <h1>{privacy.title}</h1>
      <p class="updated">{privacy.updated}</p>
      <p class="intro">{privacy.intro}</p>
    </div>
  </div>

  <article>
    {#each privacy.sections as section (section.heading)}
      <section>
        <div class="section-head">
          <h2>{section.heading}</h2>
          <StripeRule />
        </div>
        {#each section.paragraphs as paragraph, index (index)}
          <p>{#each linked(paragraph) as part, at (at)}{#if part.href}<a href={part.href} rel="noopener">{part.text}</a>{:else}{part.text}{/if}{/each}</p>
        {/each}
      </section>
    {/each}
    <p class="guide-link"><a href={pathFor(locale, 'guide-privacy')}>{privacy.guideLink}</a></p>
  </article>
</PageShell>

<style>
  /* The page a reader opens while deciding whether to trust the app with
     their journal. It stays a reading column: the direction's colour arrives
     as the motif at the top and the stripe rule each heading hangs from, and
     nowhere near the running text. */

  .masthead {
    position: relative;
    overflow: clip;
    border-bottom: 1px solid var(--hairline);
  }

  .sun-well {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .masthead-inner {
    position: relative;
    max-width: 48rem;
    margin: 0 auto;
    padding: clamp(2.5rem, 8vh, 5rem) clamp(1rem, 4vw, 2.5rem) clamp(2.5rem, 7vh, 4rem);
  }

  /* A page's title, which is the app's door title: the display face at 800,
     one step tighter than --display-track because it runs past 48px. */
  h1 {
    font-size: clamp(1.9rem, 4.8vw, 3.25rem);
    letter-spacing: var(--display-track-tight);
    margin: 0 0 1.5rem;
    max-width: 24ch;
  }

  /* The body face: an intro is content, and content is not set in the
     display face (the app's rule 2). */
  .intro {
    font-size: clamp(1.125rem, 2vw, 1.4rem);
    font-weight: var(--weight-medium);
    line-height: 1.4;
    color: var(--text-2);
    max-width: 42ch;
    margin: 0;
  }

  .updated {
    margin: 0 0 0.75rem;
    font-size: 1rem;
    color: var(--text-2);
  }

  article {
    max-width: 48rem;
    margin: 0 auto;
    padding: clamp(2.5rem, 7vh, 4.5rem) clamp(1rem, 4vw, 2.5rem) clamp(4rem, 12vh, 8rem);
  }

  section {
    margin-bottom: clamp(2.5rem, 7vh, 4rem);
  }

  section:last-child {
    margin-bottom: 0;
  }

  .guide-link {
    margin: 2rem 0 0;
  }

  .guide-link a {
    display: inline-block;
    padding-block: 0.7rem;
  }

  .section-head {
    display: grid;
    gap: 0.85rem;
    margin-bottom: 1.5rem;
  }

  h2 {
    font-size: clamp(1.35rem, 2.6vw, 1.85rem);
    margin: 0;
  }

  article p {
    max-width: 62ch;
    color: var(--text-2);
    overflow-wrap: anywhere;
  }

  /* The 44px target without moving the lines: padding on an inline box
     reaches past its line and changes no layout. */
  article p a {
    padding-block: 0.7rem;
  }
</style>
