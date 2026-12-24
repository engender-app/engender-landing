<script lang="ts">
  /* The feedback page: a short survey for the people in the app's Google
     Play closed test, sent as an e-mail from their own mail app. Polish
     and English, unlisted (`UNLISTED_PAGES` in site.ts).

     The packs page's look, reused rather than reinvented: its masthead with
     the flag sun, section heads on the stripe rule, its fields, chips and
     send block. Every question is optional, so nothing is checked but the
     whole form being empty.

     Motion. Every line that appears here opens like the packs page's rows,
     height and opacity together so whatever is below it slides; under
     reduced motion it is a short crossfade. */
  import { tick } from 'svelte';
  import { quintOut } from 'svelte/easing';
  import PageShell from '$lib/PageShell.svelte';
  import { guardUnsent } from '$lib/unsent';
  import FlagSun from '$lib/FlagSun.svelte';
  import StripeRule from '$lib/StripeRule.svelte';
  import Mark from '$lib/Mark.svelte';
  import { messages, type Locale } from '$lib/site';
  import { SUPPORT_ADDRESS, mailtoUrl } from '$lib/packs/editor';

  let { locale }: { locale: Locale } = $props();
  const f = $derived(messages[locale].feedbackPage);
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
  /** Copy binds short words to the next one with a no-break space; a mail
      app has no line to break, so the message gets plain spaces. */
  const plain = (text: string) => text.replace(/\u00a0/g, ' ');

  /** The one-answer questions, by key; a second press on the chosen chip
      clears it, since every question is optional. */
  type Single = 'howLong' | 'often' | 'crashed' | 'easy' | 'speed' | 'rating' | 'recommend';
  let picked = $state<Record<Single, string>>({ howLong: '', often: '', crashed: '', easy: '', speed: '', rating: '', recommend: '' });
  let mostly = $state<string[]>([]);
  let start = $state('');
  let good = $state('');
  let bad = $state('');
  let missing = $state('');
  let phone = $state('');

  function toggle(option: string) {
    mostly = mostly.includes(option) ? mostly.filter((o) => o !== option) : [...mostly, option];
  }

  /** The message: each answered question as a line, its answer under it,
      unanswered ones left out. The order is the page's, whatever order the
      chips were pressed in. */
  const message = $derived(
    [
      [f.howLong, picked.howLong],
      [f.often, picked.often],
      [f.mostly, f.mostlyOptions.filter((option) => mostly.includes(option)).join(', ')],
      [f.crashed, picked.crashed],
      [f.start, start.trim()],
      [f.good, good.trim()],
      [f.bad, bad.trim()],
      [f.missing, missing.trim()],
      [f.easy, picked.easy],
      [f.speed, picked.speed],
      [f.rating, picked.rating],
      [f.recommend, picked.recommend],
      [f.phone, phone.trim()],
    ]
      .filter(([, answer]) => answer)
      .map(([question, answer]) => `${plain(question)}\n${answer}`)
      .join('\n\n'),
  );

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Everything the page says to a screen reader goes through one region
      that is always in the document. Emptied first, so the same sentence
      twice is read twice. */
  let announcement = $state('');
  async function announce(text: string) {
    announcement = '';
    await tick();
    requestAnimationFrame(() => (announcement = text));
  }

  function crossfade(_node: HTMLElement, { duration = 120 }: { duration?: number } = {}) {
    return { duration, css: (t: number) => `opacity: ${t}` };
  }

  /** The packs page's row opening: height, margins, padding and opacity
      together, opacity behind the height on the way in and ahead of it on
      the way out, so no line is cut by the clip at full ink. */
  function disclose(node: HTMLElement, { duration = 240 }: { duration?: number } = {}) {
    if (reduced()) return crossfade(node);
    const style = getComputedStyle(node);
    const height = node.offsetHeight;
    const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    const [mt, mb, pt, pb] = ['margin-top', 'margin-bottom', 'padding-top', 'padding-bottom'].map(px);
    return {
      duration,
      easing: quintOut,
      css: (t: number) =>
        `overflow: clip; height: ${t * height}px; margin-top: ${t * mt}px; margin-bottom: ${t * mb}px; ` +
        `padding-top: ${t * pt}px; padding-bottom: ${t * pb}px; opacity: ${Math.min(1, t * t * 1.4)};`,
    };
  }

  /** A textarea as tall as its text, from the packs page: a hidden copy
      measures the text and the height moves there on a short transition. */
  function autogrow(node: HTMLTextAreaElement) {
    const mirror = document.createElement('div');
    mirror.className = 'mirror';
    mirror.setAttribute('aria-hidden', 'true');
    node.after(mirror);
    const style = getComputedStyle(node);
    for (const property of ['font', 'letter-spacing', 'line-height', 'padding', 'border', 'box-sizing', 'white-space', 'overflow-wrap']) {
      mirror.style.setProperty(property, style.getPropertyValue(property));
    }
    let first = true;
    const fit = () => {
      mirror.style.width = `${node.offsetWidth}px`;
      mirror.textContent = `${node.value}\u200b`;
      const height = `${Math.max(mirror.offsetHeight, parseFloat(style.minHeight) || 0)}px`;
      if (height === node.style.height) return;
      if (first) {
        node.style.transition = 'none';
        node.style.height = height;
        void node.offsetHeight;
        node.style.transition = '';
        first = false;
      } else {
        node.style.height = height;
      }
    };
    const resize = new ResizeObserver(() => fit());
    resize.observe(node);
    node.addEventListener('input', fit);
    fit();
    return {
      destroy() {
        resize.disconnect();
        node.removeEventListener('input', fit);
        mirror.remove();
      },
    };
  }

  /* ---- Sending ---------------------------------------------------------- */

  /** Set by a press on an empty form, and cleared by the first answer. */
  let attempted = $state(false);
  const empty = $derived(attempted && !message);

  let mail = $state('');
  /** What has already gone into a mail or onto the clipboard, so leaving after
      that is not questioned. */
  let handedOver = '';
  guardUnsent(() => message !== '' && message !== handedOver);

  let copied = $state<{ ok: boolean; text: string } | null>(null);

  function sendable(): boolean {
    if (message) return true;
    attempted = true;
    announce(f.empty);
    return false;
  }

  /** Follows a link the way a click on it would, from an anchor in the
      document: Firefox ignores a click on a detached one. */
  function follow(href: string) {
    const anchor = Object.assign(document.createElement('a'), { href });
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  function send() {
    if (!sendable()) return;
    mail = mailtoUrl(f.emailSubject, message);
    handedOver = message;
    follow(mail);
    announce(plain(f.sent));
  }

  /** The clipboard API where there is one, a selection copy where there is
      not (a page served without HTTPS). */
  function writeClipboard(text: string): Promise<boolean> {
    const selected = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      Object.assign(area.style, { position: 'fixed', top: '0', left: '0', opacity: '0', whiteSpace: 'pre' });
      document.body.append(area);
      area.select();
      let done = false;
      try {
        done = document.execCommand('copy');
      } catch {
        done = false;
      }
      area.remove();
      return done;
    };
    if (!navigator.clipboard?.writeText) return Promise.resolve(selected());
    return navigator.clipboard.writeText(text).then(() => true, selected);
  }

  async function copy() {
    if (!sendable()) return;
    const text = message;
    const ok = await writeClipboard(text);
    copied = { ok, text };
    if (ok) handedOver = text;
    announce(plain(ok ? fill(f.copied, { address: SUPPORT_ADDRESS }) : f.copyFailed));
  }

  /** The fallback sentence around its inline copy button. */
  const fallbackParts = $derived(fill(f.sentFallback, { address: SUPPORT_ADDRESS }).split('{copy}'));
</script>

{#snippet single(key: Single, label: string, options: readonly string[], hint?: string)}
  <div class="field">
    <span class="label" id="{key}-label">{label}</span>
    {#if hint}<p class="hint" id="{key}-hint">{hint}</p>{/if}
    <div class="chips" role="group" aria-labelledby="{key}-label" aria-describedby={hint ? `${key}-hint` : undefined}>
      {#each options as option (option)}
        <button
          type="button"
          class="chip"
          aria-pressed={picked[key] === option}
          onclick={() => (picked[key] = picked[key] === option ? '' : option)}>{option}</button
        >
      {/each}
    </div>
  </div>
{/snippet}

{#snippet open(id: string, label: string, get: () => string, set: (value: string) => void)}
  <div class="field">
    <label class="label" for={id}>{label}</label>
    <div class="grow">
      <textarea {id} rows="4" bind:value={get, set} use:autogrow></textarea>
    </div>
  </div>
{/snippet}

<PageShell {locale} page="feedback" title={f.title}>
  <div class="masthead">
    <div class="sun-well" aria-hidden="true">
      <FlagSun placement="corner" size="clamp(150px, 26vw, 340px)" />
    </div>
    <div class="masthead-inner">
      <h1>{f.title}</h1>
      <p class="intro">{f.intro}</p>
    </div>
  </div>

  <div class="feedback">
    <p class="vh" role="status" aria-live="polite">{announcement}</p>

    <section aria-labelledby="usage-heading">
      <div class="section-head">
        <h2 id="usage-heading">{f.usage}</h2>
        <StripeRule />
      </div>

      {@render single('howLong', f.howLong, f.howLongOptions)}
      {@render single('often', f.often, f.oftenOptions)}

      <div class="field">
        <span class="label" id="mostly">{f.mostly}</span>
        <p class="hint" id="mostly-hint">{f.mostlyHint}</p>
        <div class="chips" role="group" aria-labelledby="mostly" aria-describedby="mostly-hint">
          {#each f.mostlyOptions as option (option)}
            <button type="button" class="chip" aria-pressed={mostly.includes(option)} onclick={() => toggle(option)}>{option}</button>
          {/each}
        </div>
      </div>
      {@render single('crashed', f.crashed, f.crashedOptions)}
    </section>

    <section aria-labelledby="remarks-heading">
      <div class="section-head">
        <h2 id="remarks-heading">{f.remarks}</h2>
        <StripeRule />
      </div>

      {@render open('feedback-start', f.start, () => start, (v) => (start = v))}

      <div class="field">
        <label class="label" for="feedback-good">{f.good}</label>
        <div class="grow">
          <textarea id="feedback-good" rows="4" bind:value={good} use:autogrow></textarea>
        </div>
      </div>

      <div class="field">
        <label class="label" for="feedback-bad">{f.bad}</label>
        <p class="hint" id="feedback-bad-hint">{f.badHint}</p>
        <div class="grow">
          <textarea id="feedback-bad" rows="4" bind:value={bad} use:autogrow aria-describedby="feedback-bad-hint"></textarea>
        </div>
      </div>

      <div class="field">
        <label class="label" for="feedback-missing">{f.missing}</label>
        <div class="grow">
          <textarea id="feedback-missing" rows="4" bind:value={missing} use:autogrow></textarea>
        </div>
      </div>

      {@render single('easy', f.easy, f.easyOptions)}
      {@render single('speed', f.speed, f.speedOptions)}
      {@render single('rating', f.rating, f.ratingOptions, f.ratingHint)}
      {@render single('recommend', f.recommend, f.recommendOptions)}

      <div class="field phone">
        <label class="label" for="feedback-phone">{f.phone}</label>
        <p class="hint" id="feedback-phone-hint">{f.phoneHint}</p>
        <input id="feedback-phone" bind:value={phone} autocomplete="off" aria-describedby="feedback-phone-hint" />
      </div>
    </section>

    <section class="send" aria-labelledby="send-heading">
      <div class="section-head">
        <h2 id="send-heading">{f.send}</h2>
        <StripeRule />
      </div>
      <p class="send-intro">{fill(f.sendIntro, { address: SUPPORT_ADDRESS })}</p>
      <div class="actions">
        <button type="button" class="cta" onclick={send}>
          <Mark name="mail" size="1.2em" />
          {f.sendAction}
        </button>
        <button type="button" class="secondary" onclick={copy}>
          <Mark name="clipboard" size="1.2em" />
          {f.copyAction}
        </button>
      </div>
      {#if empty}
        <p class="problem" transition:disclose>{f.empty}</p>
      {/if}
      {#if mail}
        <div class="result sent" transition:disclose>
          <p>{f.sent} <a href={mail}>{f.sentAgain}</a></p>
          <!-- Once the text is copied, the line below says so and this one has
               nothing left to offer. Its own block toggles, so it is local. -->
          {#if !copied?.ok}
            <p transition:disclose>
              {fallbackParts[0]}<button type="button" class="inline" onclick={copy}>{f.sentFallbackCopy}</button>{fallbackParts[1]}
            </p>
          {/if}
        </div>
      {/if}
      {#if copied}
        <div class="result copied" transition:disclose>
          <!-- Copied and could-not-copy share one cell and crossfade, so a
               second copy that ends the other way never blanks the line. -->
          <div class="swap">
            {#key copied.ok}
              <p transition:crossfade={{ duration: 150 }}>{copied.ok ? fill(f.copied, { address: SUPPORT_ADDRESS }) : f.copyFailed}</p>
            {/key}
          </div>
          {#if !copied.ok}
            <textarea
              class="copy-out"
              readonly
              rows="8"
              aria-label={f.copyLabel}
              value={copied.text}
              onfocus={(event) => event.currentTarget.select()}
              transition:disclose
            ></textarea>
          {/if}
        </div>
      {/if}
    </section>
  </div>
</PageShell>

<style>
  /* The packs page's masthead, column and controls, copied because their
     styles are scoped to that component. */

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
    max-width: 56rem;
    margin: 0 auto;
    padding: clamp(2.5rem, 8vh, 5rem) clamp(1rem, 4vw, 2.5rem) clamp(2.5rem, 7vh, 4rem);
  }

  h1 {
    font-size: clamp(1.9rem, 4.8vw, 3.25rem);
    letter-spacing: var(--display-track-tight);
    margin: 0 0 1.5rem;
    max-width: 24ch;
  }

  .intro {
    font-size: clamp(1.125rem, 2vw, 1.4rem);
    font-weight: var(--weight-medium);
    line-height: 1.4;
    color: var(--text-2);
    max-width: 42ch;
    margin: 0;
  }

  .feedback {
    max-width: 56rem;
    margin: 0 auto;
    padding: clamp(2rem, 6vh, 3.5rem) clamp(1rem, 4vw, 2.5rem) clamp(4rem, 12vh, 8rem);
  }

  .intro,
  .feedback p {
    text-wrap: pretty;
  }

  section + section {
    margin-top: clamp(2.5rem, 7vh, 4rem);
  }

  .section-head {
    display: grid;
    gap: 0.85rem;
    margin-bottom: 1.5rem;
  }

  .section-head h2 {
    font-size: clamp(1.35rem, 2.6vw, 1.85rem);
    margin: 0;
  }

  /* ---- Fields ----------------------------------------------------------- */

  .field {
    display: grid;
    gap: 0.4rem;
    align-content: start;
  }

  .field + .field {
    margin-top: 1.5rem;
  }

  .label {
    font-size: 0.875rem;
    font-weight: var(--weight-bold);
    color: var(--text-2);
  }

  .hint {
    margin: -0.15rem 0 0.15rem;
    font-size: 0.875rem;
    color: var(--text-2);
    max-width: 62ch;
  }

  input,
  textarea {
    font: inherit;
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--outline);
    border-radius: var(--r-block);
    min-height: var(--target);
    width: 100%;
    padding: 0.55rem 0.85rem;
    transition: border-color var(--dur-fast) var(--ease-out);
  }

  input:hover,
  textarea:hover {
    border-color: color-mix(in oklab, var(--text) 32%, transparent);
  }

  input:focus-visible,
  textarea:focus-visible {
    border-color: var(--accent-2);
  }

  textarea {
    display: block;
    resize: none;
    overflow: hidden;
    line-height: 1.5;
    min-height: calc(4 * 1.5em + 2 * 0.75rem + 2px);
    padding-block: 0.75rem;
    transition:
      border-color var(--dur-fast) var(--ease-out),
      height var(--dur-fast) var(--ease-out);
  }

  .phone input {
    max-width: 24rem;
  }

  .grow {
    position: relative;
  }

  .grow :global(.mirror) {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
    white-space: pre-wrap;
    overflow-wrap: break-word;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .chip {
    min-height: var(--target);
    padding: 0 1.1rem;
    border: 1px solid var(--outline);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-medium);
    cursor: pointer;
    transition:
      border-color var(--dur-fast) var(--ease-out),
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }

  .chip:hover {
    border-color: var(--accent-2);
  }

  .chip[aria-pressed='true'] {
    background: var(--text);
    border-color: var(--text);
    color: var(--bg);
  }

  /* ---- Sending ---------------------------------------------------------- */

  .send-intro {
    margin: -0.5rem 0 1.5rem;
    color: var(--text-2);
    max-width: 62ch;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .actions :global(.mark) {
    vertical-align: 0;
  }

  .cta,
  .secondary {
    font-size: 1rem;
    padding: 0.7rem 1.25rem;
    cursor: pointer;
  }

  .secondary {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: var(--target);
    border: 1px solid var(--outline);
    border-radius: var(--r-block);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    font-weight: var(--weight-bold);
    transition: border-color var(--dur-fast) var(--ease-out);
  }

  .secondary:hover {
    border-color: var(--accent-2);
  }

  .problem {
    margin: 0;
    padding-top: 0.75rem;
    font-size: 0.875rem;
    font-weight: var(--weight-medium);
    color: var(--text);
  }

  .result {
    padding-top: 0.75rem;
    max-width: 62ch;
  }

  .result p {
    margin: 0.35rem 0 0;
    font-size: 0.9375rem;
  }

  .swap {
    display: grid;
  }

  .swap > p {
    grid-area: 1 / 1;
  }

  .result a,
  .inline {
    font-weight: var(--weight-bold);
    text-underline-offset: 0.2em;
  }

  /* A text button inside a sentence, with a 44px target drawn round it. */
  .inline {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-bold);
    text-decoration: underline;
    cursor: pointer;
  }

  .inline::before {
    content: '';
    position: absolute;
    inset: calc((1.5em - var(--target)) / 2) -0.25rem;
  }

  .copy-out {
    margin-top: 0.6rem;
    font-size: 0.8125rem;
  }

  /* On a phone the site's fixed bar is two rows, about 130px of an 844px
     screen, and it would sit over the field being written, as on the packs
     page. It stays at the foot of the document instead. */
  @media (max-width: 40rem) {
    :global(body:has(.feedback) .bar) {
      position: static;
    }

    :global(body:has(.feedback)) {
      padding-bottom: 0;
    }
  }
</style>
