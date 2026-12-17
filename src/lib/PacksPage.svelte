<script lang="ts">
  /* The packs page: write a country pack, or update one, and send it.

     Direction (impeccable, seed caa2b31e, candidate 3 of 6). THESIS: the
     editor is the set as the app draws it, written in place - a group head
     with its rule, the provenance texts, then rows of steps with a tick box,
     a title and a sub-line note - instead of an admin form of stacked boxes.
     OWN-WORLD: the landing's paper, Outfit 800 heads on the stripe rule,
     Nunito rows on hairlines, 6px corners, the live-flag action for the one
     primary send. STORY: pick a country, see its pack the way a reader will,
     change it, send it one of two ways, and be told it worked. FIRST
     VIEWPORT: the masthead with the flag sun, then the country and language
     pickers at 44px on one line. Raise, from the orienteering map: when a
     pack is being updated, each row says whether it is new or changed, since
     a changed step goes out under a new key and loses its translations.

     Motion. Every appearance travels: a row opens from nothing (height and
     opacity together, so whatever is below it slides rather than jumps) and
     closes the same way, a move is a FLIP of every row that changed place, a
     step number crossfades, and switching country fades the whole pack out
     and the next one in. Under reduced motion each of these is a short
     crossfade and nothing travels. */
  import { onMount, tick } from 'svelte';
  import { quintOut } from 'svelte/easing';
  import PageShell from '$lib/PageShell.svelte';
  import FlagSun from '$lib/FlagSun.svelte';
  import StripeRule from '$lib/StripeRule.svelte';
  import Mark from '$lib/Mark.svelte';
  import { messages, type Locale } from '$lib/site';
  import { BUNDLED_PACKS } from '$lib/packs/bundled';
  import { COUNTRIES, LANGUAGES, countryName, languageName, likelyLanguage } from '$lib/packs/places';
  import {
    SUPPORT_ADDRESS,
    draftFromPack,
    draftProblems,
    issueUrl,
    mailtoUrl,
    newDraft,
    packFileName,
    stepId,
    stepState,
    submissionFrom,
    submissionText,
    type Draft,
  } from '$lib/packs/editor';

  let { locale }: { locale: Locale } = $props();

  const p = $derived(messages[locale].packsPage);
  const fill = (text: string, values: Record<string, string | number>) =>
    text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));

  /* ---- Choosing a country ---------------------------------------------- */

  const packFor = (cc: string) => BUNDLED_PACKS.find(({ pack }) => pack.key === cc);
  const packCountries = $derived(
    BUNDLED_PACKS.map(({ pack }) => ({ code: pack.key, name: countryName(locale, pack.key) })),
  );
  const otherCountries = $derived(
    COUNTRIES.filter((code) => !packFor(code.toLowerCase()))
      .map((code) => ({ code: code.toLowerCase(), name: countryName(locale, code) }))
      .sort((a, b) => a.name.localeCompare(b.name, locale)),
  );

  /** One draft per country picked this visit, so going back to a country
      finds its edits where they were left. */
  let drafts = $state<Record<string, Draft>>({});
  /** What each draft looked like when it opened, to know whether leaving the
      page would lose anything. */
  const opened: Record<string, string> = {};
  /** The country in the select, and the one whose pack is on screen. They
      differ only while one pack fades out for the next. */
  let picked = $state('');
  let shownCc = $state('');
  const draft = $derived(shownCc ? drafts[shownCc] : undefined);
  const base = $derived(shownCc ? packFor(shownCc) : undefined);

  const languages = $derived.by(() => {
    if (!draft) return [];
    const codes = new Set([...LANGUAGES, draft.source]);
    return [...codes].sort((a, b) => languageName(locale, a).localeCompare(languageName(locale, b), locale));
  });

  const reviewed = $derived(
    base ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { dateStyle: 'long' }).format(new Date(`${base.pack.reviewedOn}T12:00:00`)) : '',
  );

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let packEl = $state<HTMLElement>();

  async function choose(cc: string) {
    picked = cc;
    if (!drafts[cc]) {
      const bundle = packFor(cc);
      const source = likelyLanguage(cc);
      drafts[cc] = bundle ? draftFromPack(bundle) : newDraft(cc, source, countryName(source, cc));
      opened[cc] = submissionText(submissionFrom(drafts[cc], bundle));
    }
    if (!shownCc || !packEl) {
      shownCc = cc;
      return;
    }
    /* A handover in place: the pack on screen fades out, the next one takes
       its place while nothing is visible, and fades in. Everything that
       changes size is inside the faded region. */
    const out = packEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced() ? 120 : 150, fill: 'forwards' });
    await out.finished;
    if (picked !== cc) return;
    shownCc = cc;
    await tick();
    await packEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 120 : 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).finished;
    out.cancel();
  }

  function setLanguage(source: string) {
    if (!draft) return;
    /* The name follows the language while it is still the one the page
       filled in. */
    if (draft.name === countryName(draft.source, draft.cc)) draft.name = countryName(source, draft.cc);
    draft.source = source;
  }

  /* ---- Steps ----------------------------------------------------------- */

  let listEl = $state<HTMLOListElement>();
  let addButton = $state<HTMLButtonElement>();

  const rowOf = (id: string) => listEl?.querySelector<HTMLElement>(`[data-step="${id}"]`) ?? null;

  async function addStep() {
    if (!draft) return;
    const id = stepId();
    draft.steps.push({ id, key: null, title: '', notes: '' });
    await tick();
    rowOf(id)?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
  }

  async function removeStep(index: number) {
    if (!draft) return;
    const [removed] = draft.steps.splice(index, 1);
    await tick();
    const next = draft.steps[index] ?? draft.steps[index - 1];
    if (next) rowOf(next.id)?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
    else addButton?.focus({ preventScroll: true });
    void removed;
  }

  /* FLIP: every row's top before the change, the change, then each row that
     moved is drawn back where it was and released. Measured with any
     running move included, so a second press mid-flight starts from where
     the rows are, not from where they were headed. */
  async function moveStep(index: number, delta: -1 | 1) {
    if (!draft || !listEl) return;
    const to = index + delta;
    if (to < 0 || to >= draft.steps.length) return;
    const rows = [...listEl.querySelectorAll<HTMLElement>('[data-step]')];
    const before = new Map(rows.map((row) => [row.dataset.step, row.getBoundingClientRect().top]));
    for (const row of rows) for (const animation of row.getAnimations()) if (animation.id === 'move') animation.cancel();
    const [step] = draft.steps.splice(index, 1);
    draft.steps.splice(to, 0, step);
    await tick();
    for (const row of listEl.querySelectorAll<HTMLElement>('[data-step]')) {
      const was = before.get(row.dataset.step);
      if (was === undefined) continue;
      const dy = was - row.getBoundingClientRect().top;
      if (Math.abs(dy) < 0.5) continue;
      const animation = reduced()
        ? row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 })
        : row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      animation.id = 'move';
      if (row.dataset.step === step.id) {
        row.classList.add('moving');
        animation.finished.then(() => row.classList.remove('moving'), () => {});
      }
    }
    /* The button pressed stays under focus; at the end of the list it is
       disabled, so focus goes to its partner. */
    const row = rowOf(step.id);
    const buttons = row?.querySelectorAll<HTMLButtonElement>('.move');
    const wanted = buttons?.[delta < 0 ? 0 : 1];
    (wanted?.disabled ? buttons?.[delta < 0 ? 1 : 0] : wanted)?.focus({ preventScroll: true });
  }

  /** A row opening from nothing, or closing to nothing: its height, its
      margins and padding and its opacity together, so the rows below it
      slide. Opacity runs ahead of the height on the way in and behind it on
      the way out, so no line of text is ever cut by the clip at full ink. */
  function disclose(node: HTMLElement, { duration = 240 }: { duration?: number } = {}) {
    if (reduced()) return { duration: 120, css: (t: number) => `opacity: ${t}` };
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

  /** A step's title is one line of text that wraps: Enter does nothing, and
      a pasted line break becomes a space. */
  function oneLine(event: KeyboardEvent) {
    if (event.key === 'Enter') event.preventDefault();
  }

  function crossfade(_node: HTMLElement, { duration = 120 }: { duration?: number } = {}) {
    return { duration, css: (t: number) => `opacity: ${t}` };
  }

  /** A textarea as tall as its text. A hidden copy with the same width and
      type measures the text, and the field's height moves there on a short
      transition, so a new line opens instead of appearing. */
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
      update: fit,
      destroy() {
        resize.disconnect();
        node.removeEventListener('input', fit);
        mirror.remove();
      },
    };
  }

  /* ---- Checking and sending -------------------------------------------- */

  /** Problems show once the person has tried to send this pack, then follow
      every edit, so a message leaves as soon as its field is fixed. */
  let attempted = $state<Record<string, boolean>>({});
  const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };
  const problems = $derived(draft && attempted[draft.cc] ? draftProblems(draft, base, today()) : { fields: {}, schema: [] });
  const blocked = $derived(Object.keys(problems.fields).length > 0 || problems.schema.length > 0);

  type GithubResult = { kind: 'opened' | 'copied' | 'copyFailed'; url: string; text: string };
  let github = $state<Record<string, GithubResult | undefined>>({});
  let emailed = $state<Record<string, boolean>>({});
  let sent = false;

  /** Copies the file while the click is still the page's: the clipboard API
      is called before the issue form opens and takes focus. Where that API
      is missing (a page not served over HTTPS), a selection copy stands in;
      its textarea keeps white space as it is, or the file loses its
      indentation on the way. */
  function copy(text: string): Promise<boolean> {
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

  /** Checks the pack; when something is wrong, shows it and puts focus on
      the first field that needs work. */
  async function ready(cc: string): Promise<boolean> {
    attempted[cc] = true;
    await tick();
    if (!blocked) return true;
    const first = document.querySelector<HTMLElement>('.packs [aria-invalid="true"]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    return false;
  }

  async function sendGithub() {
    if (!draft || !(await ready(draft.cc))) return;
    const cc = draft.cc;
    const text = submissionText(submissionFrom(draft, base));
    const { url, prefilled } = issueUrl(text, cc, draft.name.trim());
    const copying = prefilled ? Promise.resolve(true) : copy(text);
    sent = true;
    window.open(url, '_blank', 'noopener');
    const copied = await copying;
    github[cc] = { kind: prefilled ? 'opened' : copied ? 'copied' : 'copyFailed', url, text };
  }

  async function sendEmail() {
    if (!draft || !(await ready(draft.cc))) return;
    const cc = draft.cc;
    const name = packFileName(cc);
    const file = new Blob([submissionText(submissionFrom(draft, base))], { type: 'application/json' });
    const href = URL.createObjectURL(file);
    const download = Object.assign(document.createElement('a'), { href, download: name });
    download.click();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    sent = true;
    const mail = Object.assign(document.createElement('a'), {
      href: mailtoUrl(fill(p.emailSubject, { cc, name: draft.name.trim() }), fill(p.emailMessage, { file: name })),
    });
    mail.click();
    emailed[cc] = true;
  }

  onMount(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (sent) return;
      const edited = Object.entries(drafts).some(([cc, d]) => submissionText(submissionFrom(d, packFor(cc))) !== opened[cc]);
      if (edited) event.preventDefault();
    };
    addEventListener('beforeunload', guard);
    return () => removeEventListener('beforeunload', guard);
  });

  const invalid = (field: string) => (problems.fields as Record<string, string>)[field];
</script>

<PageShell {locale} page="packs" title={p.title}>
  <div class="masthead">
    <div class="sun-well" aria-hidden="true">
      <FlagSun placement="corner" size="clamp(150px, 26vw, 340px)" />
    </div>
    <div class="masthead-inner">
      <h1>{p.title}</h1>
      <p class="intro">{p.intro}</p>
    </div>
  </div>

  <div class="packs">
    <div class="pick">
      <div class="field">
        <label class="label" for="pack-country">{p.country}</label>
        <div class="select">
          <select id="pack-country" value={picked} onchange={(event) => choose(event.currentTarget.value)}>
            <option value="" disabled>{p.countryPlaceholder}</option>
            <optgroup label={p.packsSoFar}>
              {#each packCountries as country (country.code)}
                <option value={country.code}>{country.name}</option>
              {/each}
            </optgroup>
            <optgroup label={p.allCountries}>
              {#each otherCountries as country (country.code)}
                <option value={country.code}>{country.name}</option>
              {/each}
            </optgroup>
          </select>
          <Mark name="chevronDown" size="1.25rem" />
        </div>
      </div>
    </div>

    {#if draft}
      <div class="pack" bind:this={packEl} transition:disclose={{ duration: 380 }}>
        <p class="status" role="status">
          {base ? fill(p.existing, { country: countryName(locale, draft.cc), date: reviewed }) : p.fresh}
        </p>
        {#if !base}
          <div class="field language">
            <label class="label" for="pack-language">{p.language}</label>
            <div class="select">
              <select id="pack-language" value={draft.source} onchange={(event) => setLanguage(event.currentTarget.value)}>
                {#each languages as code (code)}
                  <option value={code}>{languageName(locale, code)}</option>
                {/each}
              </select>
              <Mark name="chevronDown" size="1.25rem" />
            </div>
          </div>
        {/if}

        <div class="set-head">
          <label class="label" for="pack-name">{p.name}</label>
          <input
            id="pack-name"
            class="name"
            bind:value={draft.name}
            autocomplete="off"
            lang={draft.source}
            aria-invalid={!!invalid('name')}
            aria-describedby={invalid('name') ? 'pack-name-problem' : undefined}
          />
          <StripeRule />
          {#if invalid('name')}
            <p class="problem" id="pack-name-problem" transition:disclose>{p.missing}</p>
          {/if}
        </div>

        {#each [['caveat', p.caveat, p.caveatHint], ['markerNote', p.markerNote, p.markerNoteHint], ['sources', p.sources, p.sourcesHint]] as const as [field, label, hint] (field)}
          <div class="field text">
            <label class="label" for={`pack-${field}`}>{label}</label>
            <p class="hint" id={`pack-${field}-hint`}>{hint}</p>
            <div class="grow">
              <textarea
                id={`pack-${field}`}
                rows="2"
                lang={draft.source}
                bind:value={draft[field]}
                use:autogrow
                aria-invalid={!!invalid(field)}
                aria-describedby={`pack-${field}-hint${invalid(field) ? ` pack-${field}-problem` : ''}`}
              ></textarea>
            </div>
            {#if invalid(field)}
              <p class="problem" id={`pack-${field}-problem`} transition:disclose>{p.missing}</p>
            {/if}
          </div>
        {/each}

        <div class="steps-head">
          <h2>{p.steps}</h2>
          <p class="hint" id="steps-hint">{p.stepsHint}</p>
        </div>

        <ol class="steps" bind:this={listEl} aria-describedby="steps-hint">
          {#each draft.steps as step, index (step.id)}
            {@const state = stepState(step, base)}
            <li class="step" data-step={step.id} transition:disclose={{ duration: 240 }}>
              <div class="row">
                <span class="box" aria-hidden="true">
                  {#key index}
                    <span class="number tnum" in:crossfade out:crossfade>{index + 1}</span>
                  {/key}
                </span>
                <div class="row-fields">
                  <label class="vh" for={`${step.id}-title`}>{fill(p.step, { n: index + 1 })}</label>
                  <div class="grow">
                    <textarea
                      id={`${step.id}-title`}
                      class="title"
                      rows="1"
                      bind:value={step.title}
                      placeholder={fill(p.step, { n: index + 1 })}
                      lang={draft.source}
                      use:autogrow
                      onkeydown={oneLine}
                      oninput={(event) => (step.title = event.currentTarget.value.replace(/\s*\n\s*/g, ' '))}
                      aria-invalid={!!invalid(`${step.id}.title`)}
                      aria-describedby={invalid(`${step.id}.title`) ? `${step.id}-title-problem` : undefined}
                    ></textarea>
                  </div>
                  {#if invalid(`${step.id}.title`)}
                    <p class="problem" id={`${step.id}-title-problem`} transition:disclose>{p.missingTitle}</p>
                  {/if}
                  <label class="vh" for={`${step.id}-notes`}>{p.note}</label>
                  <div class="grow">
                    <textarea
                      id={`${step.id}-notes`}
                      class="notes"
                      rows="1"
                      placeholder={p.note}
                      lang={draft.source}
                      bind:value={step.notes}
                      use:autogrow
                      aria-invalid={!!invalid(`${step.id}.notes`)}
                      aria-describedby={invalid(`${step.id}.notes`) ? `${step.id}-notes-problem` : undefined}
                    ></textarea>
                  </div>
                  {#if invalid(`${step.id}.notes`)}
                    <p class="problem" id={`${step.id}-notes-problem`} transition:disclose>{p.tooManyNotes}</p>
                  {/if}
                </div>
                <div class="controls">
                  <div class="buttons">
                    <button
                      type="button"
                      class="icon move"
                      aria-label={fill(p.moveUp, { n: index + 1 })}
                      disabled={index === 0}
                      onclick={() => moveStep(index, -1)}
                    >
                      <Mark name="arrowUp" size="1.25rem" />
                    </button>
                    <button
                      type="button"
                      class="icon move"
                      aria-label={fill(p.moveDown, { n: index + 1 })}
                      disabled={index === draft.steps.length - 1}
                      onclick={() => moveStep(index, 1)}
                    >
                      <Mark name="arrowDown" size="1.25rem" />
                    </button>
                    <button type="button" class="icon" aria-label={fill(p.remove, { n: index + 1 })} onclick={() => removeStep(index)}>
                      <Mark name="trash" size="1.25rem" />
                    </button>
                  </div>
                  {#if state !== 'kept'}
                    <span class="tag" transition:crossfade={{ duration: 150 }}>{state === 'new' ? p.added : p.changed}</span>
                  {/if}
                </div>
              </div>
            </li>
          {/each}
        </ol>
        {#if invalid('steps')}
          <p class="problem" transition:disclose>{p.noSteps}</p>
        {/if}

        <button type="button" class="add" bind:this={addButton} onclick={addStep}>
          <Mark name="plus" size="1.25rem" />
          {p.addStep}
        </button>

        <section class="send" aria-labelledby="send-heading">
          <div class="section-head">
            <h2 id="send-heading">{p.send}</h2>
            <StripeRule />
          </div>
          <div class="routes">
            <div class="route">
              <h3>{p.githubName}</h3>
              <p>{p.githubBody}</p>
              <button type="button" class="cta" onclick={sendGithub}>
                <Mark name="github" size="1.2em" />
                {p.githubAction}
              </button>
              {#if github[draft.cc]}
                {@const result = github[draft.cc]!}
                <div class="result" role="status" transition:disclose>
                  {#if result.kind === 'opened'}
                    <p>{p.githubOpened} <a href={result.url} target="_blank" rel="noopener">{p.githubAgain}</a></p>
                  {:else if result.kind === 'copied'}
                    <p>{p.githubCopied} <a href={result.url} target="_blank" rel="noopener">{p.githubForm}</a></p>
                  {:else}
                    <p>{p.githubCopyFailed} <a href={result.url} target="_blank" rel="noopener">{p.githubForm}</a></p>
                    <textarea class="copy-out" readonly rows="6" value={result.text} onfocus={(event) => event.currentTarget.select()}></textarea>
                  {/if}
                </div>
              {/if}
            </div>
            <div class="route">
              <h3>{p.emailName}</h3>
              <p>{fill(p.emailBody, { file: packFileName(draft.cc), address: SUPPORT_ADDRESS })}</p>
              <button type="button" class="secondary" onclick={sendEmail}>
                <Mark name="mail" size="1.2em" />
                {p.emailAction}
              </button>
              {#if emailed[draft.cc]}
                <div class="result" role="status" transition:disclose>
                  <p>{fill(p.emailDone, { file: packFileName(draft.cc), address: SUPPORT_ADDRESS })}</p>
                </div>
              {/if}
            </div>
          </div>
          {#if attempted[draft.cc] && blocked}
            <div class="summary" role="alert" transition:disclose>
              {#if Object.keys(problems.fields).length > 0}
                <p>{p.summary}</p>
              {:else}
                <p>{p.schema}</p>
                <ul>
                  {#each problems.schema as line (line)}<li>{line}</li>{/each}
                </ul>
              {/if}
            </div>
          {/if}
        </section>
      </div>
    {/if}
  </div>
</PageShell>

<style>
  /* Widths and the masthead are the privacy page's: a reference page that
     a reader works in, in the site's reading column. */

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

  .packs {
    max-width: 48rem;
    margin: 0 auto;
    padding: clamp(2rem, 6vh, 3.5rem) clamp(1rem, 4vw, 2.5rem) clamp(4rem, 12vh, 8rem);
  }

  /* ---- Fields: the app's .input, at this site's corner and line ------- */

  .field {
    display: grid;
    gap: 0.4rem;
    align-content: start;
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
  textarea,
  select {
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
  textarea:hover,
  select:hover {
    border-color: color-mix(in oklab, var(--text) 32%, transparent);
  }

  input:focus-visible,
  textarea:focus-visible,
  select:focus-visible {
    border-color: var(--accent-2);
  }

  /* Invalid is a stronger edge in the text's own ink, not a colour: colour
     never judges on this site. */
  [aria-invalid='true'] {
    border-color: var(--text);
  }

  ::placeholder {
    color: var(--text-2);
    font-weight: var(--weight-regular);
    opacity: 1;
  }

  textarea {
    display: block;
    resize: none;
    overflow: hidden;
    line-height: 1.5;
    /* One line comes to exactly the 44px target, so a title's single line
       shares its centre with the tick box and the buttons beside it. */
    padding-block: calc((var(--target) - 1.5em - 2px) / 2);
    transition:
      border-color var(--dur-fast) var(--ease-out),
      height var(--dur-fast) var(--ease-out);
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

  .select {
    position: relative;
    color: var(--text-2);
  }

  select {
    appearance: none;
    padding-right: 2.5rem;
    cursor: pointer;
  }

  .select :global(.mark) {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    translate: 0 -50%;
    pointer-events: none;
  }

  .pick {
    max-width: 24rem;
  }

  .field.language {
    max-width: 24rem;
    margin-top: 1.25rem;
  }

  .status {
    margin: 1rem 0 0;
    font-size: 0.9375rem;
    color: var(--text-2);
  }

  .problem {
    margin: 0;
    padding-top: 0.15rem;
    font-size: 0.875rem;
    font-weight: var(--weight-medium);
    color: var(--text);
  }

  /* ---- The set: a group head, its texts, its rows --------------------- */

  .set-head {
    display: grid;
    gap: 0.4rem;
    margin-top: clamp(2.25rem, 6vh, 3.25rem);
    margin-bottom: 1.75rem;
  }

  /* The set's name is the group heading the app draws over its rows, so it
     is set as one: the display face at a section heading's size, flush on
     the page, with the stripe rule under it. */
  .name {
    font-family: var(--font-display);
    font-weight: var(--weight-display);
    font-size: clamp(1.35rem, 2.6vw, 1.85rem);
    letter-spacing: var(--display-track);
    line-height: 1.1;
    background: transparent;
    border-color: transparent;
    padding-inline: 0;
    margin-bottom: 0.35rem;
  }

  .name:hover {
    border-color: transparent;
  }

  .name:focus-visible,
  .name[aria-invalid='true'] {
    padding-inline: 0.6rem;
    border-color: var(--outline);
  }

  .field.text {
    margin-bottom: 1.25rem;
  }

  .steps-head {
    margin-top: clamp(2.25rem, 6vh, 3.25rem);
  }

  .steps-head h2 {
    font-size: 1.125rem;
    font-family: var(--font-body);
    font-weight: var(--weight-bold);
    letter-spacing: normal;
    margin: 0 0 0.4rem;
  }

  .steps {
    list-style: none;
    margin: 1rem 0 0;
    padding: 0;
    border-bottom: 1px solid var(--hairline);
  }

  .step {
    position: relative;
    background: var(--bg);
    border-top: 1px solid var(--hairline);
  }

  /* The row being moved passes over the one it swaps with. */
  .step:global(.moving) {
    z-index: 1;
  }

  .row {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr) auto;
    column-gap: 0.75rem;
    padding: 0.75rem 0;
  }

  /* The app's tick box, unticked, carrying the step's place in the order.
     Centred on the title field's 44px line. */
  .box {
    display: grid;
    width: 2rem;
    height: 2rem;
    margin-top: calc((var(--target) - 2rem) / 2);
    place-items: center;
    border: 1.5px solid var(--outline);
    border-radius: var(--r-block);
    color: var(--text-2);
    font-size: 0.8125rem;
    font-weight: var(--weight-bold);
  }

  .number {
    grid-area: 1 / 1;
  }

  .row-fields {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
  }

  .title {
    font-weight: var(--weight-bold);
  }

  .notes {
    font-size: 0.9375rem;
    color: var(--text-2);
  }

  .controls {
    display: grid;
    justify-items: end;
    align-content: start;
    gap: 0.25rem;
  }

  .buttons {
    display: flex;
  }

  .icon {
    display: grid;
    place-items: center;
    width: var(--target);
    height: var(--target);
    padding: 0;
    border: 0;
    border-radius: var(--r-block);
    background: transparent;
    color: var(--text-2);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out),
      opacity var(--dur-fast) var(--ease-out);
  }

  .icon :global(.mark) {
    vertical-align: 0;
  }

  .icon:hover:not(:disabled) {
    background: var(--surface-2);
    color: var(--text);
  }

  .icon:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .tag {
    padding-right: 0.75rem;
    font-size: 0.8125rem;
    font-weight: var(--weight-medium);
    color: var(--text-2);
  }

  .add {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: var(--target);
    margin-top: 0.25rem;
    padding: 0 0 0 0.375rem;
    border: 0;
    border-radius: var(--r-block);
    background: transparent;
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-bold);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }

  .add:hover {
    background: var(--surface-2);
  }

  /* ---- Sending --------------------------------------------------------- */

  .send {
    margin-top: clamp(3rem, 9vh, 5rem);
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

  /* Two things a reader picks between, so each is a cell held by a hairline,
     the way the landing page's care leads are. */
  .routes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    gap: 1.5rem clamp(1.5rem, 4vw, 2.5rem);
  }

  .route {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 0.6rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--hairline);
  }

  .route h3 {
    margin: 0;
    font-family: var(--font-body);
    font-size: 1.125rem;
    font-weight: var(--weight-bold);
    letter-spacing: normal;
  }

  .route > p {
    margin: 0 0 0.4rem;
    color: var(--text-2);
    font-size: 0.9375rem;
  }

  .route :global(.mark) {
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

  .result {
    width: 100%;
  }

  .result p,
  .summary p {
    margin: 0.35rem 0 0;
    font-size: 0.9375rem;
  }

  .result a {
    font-weight: var(--weight-bold);
    text-underline-offset: 0.2em;
  }

  .copy-out {
    margin-top: 0.6rem;
    font-size: 0.8125rem;
  }

  .summary {
    margin-top: 1.5rem;
  }

  .summary ul {
    margin: 0.35rem 0 0;
    padding-left: 1.2rem;
    font-size: 0.875rem;
    color: var(--text-2);
    overflow-wrap: anywhere;
  }

  @media (max-width: 30rem) {
    /* Three 44px controls beside a title leave the title under 160px on a
       phone, so the controls take a line of their own under the fields. */
    .row {
      grid-template-columns: 2rem minmax(0, 1fr);
    }

    .controls {
      grid-column: 2;
      grid-template-columns: auto 1fr;
      align-items: center;
      justify-items: start;
      margin-top: 0.25rem;
    }

    .buttons {
      margin-left: -0.6rem;
    }

    .tag {
      justify-self: end;
      padding-right: 0;
    }
  }
</style>
