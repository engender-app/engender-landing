<script lang="ts" module>
  /* By index into `m.tour`, whose order is ticket 02's: Home, An entry, The
     month, One day twice, Search, Six months of one scale, Milestones,
     Export, Voice, then the privacy group's three. Each was added at the end
     so the indices before it held. */
  const TOUR_SCREENS = ['home', 'entry', 'month', 'day', 'search', 'scale', 'milestones', 'export', 'voice', 'privacy', 'lock', 'disguise'];

  /* The tour as the guide shows it: everything but Export and the privacy
     screens, with Voice after the scale chart. Those four are the landing
     page's privacy group. */
  export const TOUR_FRAMES = [0, 1, 2, 3, 4, 5, 8, 6];
</script>

<script lang="ts">
  import { flagCycle } from '$lib/flagCycle.svelte';
  import { messages, type Locale } from '$lib/site';

  let { locale, screens, across }: { locale: Locale; screens: number[]; across: number } = $props();

  const m = $derived(messages[locale]);
</script>

<ol class="frames" style:--across={across}>
  {#each screens as screen, at (screen)}
    <li class="wipe" style:--reveal-index={screen}>
      <!-- Shaped like the phone the screenshot is of, and edged in a
           different stripe of the live flag each, so a row of frames is
           several of the flag's colours rather than copies of one, and each
           lands a little after the one before it (Alicja's note,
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

<style>
  /* A plain grid. No sideways strip and no pinned pan: the strip made a
     reader scroll horizontally through eight frames before meeting anything
     they explained. */
  .frames {
    display: grid;
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    gap: clamp(1rem, 2.5vw, 2rem);
    list-style: none;
    margin: 0 0 clamp(2rem, 5vh, 3rem);
    padding: 0;
    /* A frame is 9:16, so a column's width decides its height. Capped at what
       four across would each get, so a group with one frame shows it at the
       same size as a row of four. */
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

  /* A content title, so the body face at 750 - the app's rule 2. */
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

  /* Four frames in a row is unreadable on a phone; two is the most that
     leaves a caption a measure. A single frame stays single, and so does a
     row of them: seven frames one above another would be a wall of phones. */
  @media (max-width: 60rem) {
    .frames {
      grid-template-columns: repeat(min(var(--across), 2), minmax(0, 1fr));
    }
  }
</style>
