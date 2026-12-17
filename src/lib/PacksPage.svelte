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
    editCount,
    issueUrl,
    mailtoUrl,
    newDraft,
    originalOf,
    packFileName,
    stepId,
    stepState,
    submissionFrom,
    submissionText,
    type Draft,
    type DraftStep,
  } from '$lib/packs/editor';

  let { locale }: { locale: Locale } = $props();

  const p = $derived(messages[locale].packsPage);
  const fill = (text: string, values: Record<string, string | number>) =>
    text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
  /** A message with plural forms, picked by the page language's rules. */
  const plural = (forms: Record<string, string>, n: number) =>
    fill(forms[n === 0 && forms.zero ? 'zero' : new Intl.PluralRules(locale).select(n)] ?? forms.other, { n });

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
  /** Each draft as it opened, for the edit count. */
  const starts: Record<string, Draft> = {};
  /** The file each draft would send as it opened, and as it was last sent:
      leaving the page asks first while the draft differs from both. */
  const opened: Record<string, string> = {};
  const sentText: Record<string, string> = {};
  /** The country in the select, and the one whose pack is on screen. They
      differ only while one pack fades out for the next. */
  let picked = $state('');
  let shownCc = $state('');
  const draft = $derived(shownCc ? drafts[shownCc] : undefined);
  const base = $derived(shownCc ? packFor(shownCc) : undefined);
  const edits = $derived(draft ? editCount(draft, starts[draft.cc]) : 0);

  const languages = $derived.by(() => {
    if (!draft) return [];
    const codes = new Set([...LANGUAGES, draft.source]);
    return [...codes].sort((a, b) => languageName(locale, a).localeCompare(languageName(locale, b), locale));
  });

  const reviewed = $derived(
    base ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { dateStyle: 'long' }).format(new Date(`${base.pack.reviewedOn}T12:00:00`)) : '',
  );
  const statusLine = $derived(draft ? (base ? fill(p.existing, { country: countryName(locale, draft.cc), date: reviewed }) : p.fresh) : '');

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  let packEl = $state<HTMLElement>();

  /* ---- The one live region ---------------------------------------------- */

  /** Everything the page says to a screen reader goes through one region
      that is always in the document: a region inserted together with its
      text is not announced by every reader. Emptied first, so the same
      sentence twice is read twice. */
  let announcement = $state('');
  async function announce(text: string) {
    announcement = '';
    await tick();
    requestAnimationFrame(() => (announcement = text));
  }

  /* A pack swaps in place: the one on screen fades out, the next takes its
     place while nothing is visible, and fades in. The whole pack is keyed by
     country, so nothing inside it animates on its own during the swap and
     every change of size happens while it is invisible. A second pick
     mid-swap takes the fade over from the opacity it has reached, never
     from a jump; the swap's fades are the only animations named 'swap'. */
  const swaps = () => packEl?.getAnimations().filter((animation) => animation.id === 'swap') ?? [];

  async function choose(cc: string) {
    picked = cc;
    if (!drafts[cc]) {
      const bundle = packFor(cc);
      const source = likelyLanguage(cc);
      drafts[cc] = bundle ? draftFromPack(bundle) : newDraft(cc, source, countryName(source, cc));
      starts[cc] = $state.snapshot(drafts[cc]) as Draft;
      opened[cc] = submissionText(submissionFrom(drafts[cc], bundle));
    }
    if (!shownCc || !packEl) {
      shownCc = cc;
      await tick();
      announce(statusLine);
      return;
    }
    const el = packEl;
    const from = Number(getComputedStyle(el).opacity);
    for (const animation of swaps()) animation.cancel();
    const out = el.animate([{ opacity: from }, { opacity: 0 }], { duration: (reduced() ? 120 : 150) * from, fill: 'forwards' });
    out.id = 'swap';
    try {
      await out.finished;
    } catch {
      return; // a later pick cancelled this one and carries on from here
    }
    if (picked !== cc) return;
    shownCc = cc;
    await tick();
    const back = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 120 : 240, easing: EASE });
    back.id = 'swap';
    out.cancel();
    announce(statusLine);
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
  let sendHeading = $state<HTMLElement>();

  const rowOf = (id: string) => listEl?.querySelector<HTMLElement>(`[data-step="${id}"]`) ?? null;
  const focusTitle = (id: string) => rowOf(id)?.querySelector<HTMLTextAreaElement>('textarea.title')?.focus({ preventScroll: true });

  async function addStep() {
    if (!draft) return;
    const id = stepId();
    draft.steps.push({ id, key: null, title: '', notes: '' });
    await tick();
    focusTitle(id);
  }

  /** The last removed step, with where it stood, for about six seconds. */
  let removed = $state<{ step: DraftStep; index: number; cc: string; n: number } | null>(null);
  let removedTimer: ReturnType<typeof setTimeout> | undefined;

  async function removeStep(index: number) {
    if (!draft) return;
    const [step] = draft.steps.splice(index, 1);
    clearTimeout(removedTimer);
    removed = { step: $state.snapshot(step) as DraftStep, index, cc: draft.cc, n: index + 1 };
    removedTimer = setTimeout(() => (removed = null), 6000);
    announce(fill(p.removed, { n: index + 1 }));
    await tick();
    const next = draft.steps[index] ?? draft.steps[index - 1];
    if (next) focusTitle(next.id);
    else addButton?.focus({ preventScroll: true });
  }

  async function undoRemove() {
    if (!removed || !draft || removed.cc !== draft.cc) return;
    const { step, index } = removed;
    clearTimeout(removedTimer);
    removed = null;
    draft.steps.splice(Math.min(index, draft.steps.length), 0, step);
    await tick();
    focusTitle(step.id);
  }

  function restoreStep(step: DraftStep) {
    const original = originalOf(step, base);
    if (original) Object.assign(step, original);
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
        : row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 240, easing: EASE });
      animation.id = 'move';
      if (row.dataset.step === step.id) {
        row.classList.add('moving');
        animation.finished.then(() => row.classList.remove('moving'), () => {});
      }
    }
    announce(fill(p.moved, { n: to + 1 }));
    /* The button pressed stays under focus; at the end of the list it is
       disabled, so focus goes to its partner. */
    const buttons = rowOf(step.id)?.querySelectorAll<HTMLButtonElement>('.move');
    const wanted = buttons?.[delta < 0 ? 0 : 1];
    (wanted?.disabled ? buttons?.[delta < 0 ? 1 : 0] : wanted)?.focus({ preventScroll: true });
  }

  /** A fade and nothing else: the reduced-motion form of every appearance
      here, and the step number's and the tag's own. */
  function crossfade(_node: HTMLElement, { duration = 120 }: { duration?: number } = {}) {
    return { duration, css: (t: number) => `opacity: ${t}` };
  }

  /** A row opening from nothing, or closing to nothing: its height, its
      margins and padding and its opacity together, so the rows below it
      slide. Opacity runs behind the height on the way in and ahead of it on
      the way out, so no line of text is ever cut by the clip at full ink. */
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

  /** A step's title is one line of text that wraps: Enter does nothing, and
      a pasted line break becomes a space. */
  function oneLine(event: KeyboardEvent) {
    if (event.key === 'Enter') event.preventDefault();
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
  const invalid = (field: string) => (problems.fields as Record<string, string>)[field];

  /** The sentence beside the send buttons when something stops the send:
      how many fields need work and which comes first. */
  const summary = $derived.by(() => {
    if (!draft) return '';
    const fields = Object.keys(problems.fields);
    if (fields.length === 0) return problems.schema.length > 0 ? p.schema : '';
    const [first] = fields;
    const row = draft.steps.findIndex((step) => first.startsWith(`${step.id}.`));
    const name = row >= 0 ? fill(p.fields[first.endsWith('.notes') ? 'notes' : 'title'], { n: row + 1 }) : p.fields[first as 'name'];
    return fill(plural(p.summary, fields.length), { field: name });
  });

  /** Checks the draft there and then, inside the click, so the send can
      open its window in the same task. When something is wrong, shows it,
      says it, and puts focus on the first field that needs work. */
  function sendable(): boolean {
    if (!draft) return false;
    attempted[draft.cc] = true;
    const found = draftProblems(draft, base, today());
    if (Object.keys(found.fields).length === 0 && found.schema.length === 0) return true;
    tick().then(() => {
      announce(summary);
      const first = document.querySelector<HTMLElement>('.packs [aria-invalid="true"], .packs [data-problem]');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    });
    return false;
  }

  type GithubResult = { kind: 'opened' | 'copied' | 'copyFailed'; url: string; text: string };
  let github = $state<Record<string, GithubResult | undefined>>({});
  let emailed = $state<Record<string, string | undefined>>({});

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

  /** Follows a link the way a click on it would, from an anchor in the
      document: Firefox ignores a click on a detached one. */
  function follow(attributes: { href: string; download?: string }) {
    const anchor = Object.assign(document.createElement('a'), attributes);
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  async function sendGithub() {
    if (!draft || !sendable()) return;
    const cc = draft.cc;
    const text = submissionText(submissionFrom(draft, base));
    const { url, prefilled } = issueUrl(text, cc, draft.name.trim());
    const copying = prefilled ? Promise.resolve(true) : copy(text);
    window.open(url, '_blank', 'noopener');
    sentText[cc] = text;
    const copied = await copying;
    const kind = prefilled ? 'opened' : copied ? 'copied' : 'copyFailed';
    github[cc] = { kind, url, text };
    announce(kind === 'opened' ? p.githubOpened : kind === 'copied' ? p.githubCopied : p.githubCopyFailed);
  }

  /** The download first, then the email as a step of its own a frame later,
      so a browser busy with the one does not drop the other. The result
      line keeps a link to the email for when no mail app opened. */
  function sendEmail() {
    if (!draft || !sendable()) return;
    const cc = draft.cc;
    const name = packFileName(cc);
    const text = submissionText(submissionFrom(draft, base));
    const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    follow({ href, download: name });
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    sentText[cc] = text;
    const mail = mailtoUrl(fill(p.emailSubject, { cc, name: draft.name.trim() }), fill(p.emailMessage, { file: name }));
    emailed[cc] = mail;
    requestAnimationFrame(() => follow({ href: mail }));
    announce(fill(p.emailDone, { file: name, address: SUPPORT_ADDRESS }));
  }

  /** The sticky bar's Send: to the send block, focus on its heading. */
  function toSend() {
    sendHeading?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    sendHeading?.focus({ preventScroll: true });
  }

  onMount(() => {
    const guard = (event: BeforeUnloadEvent) => {
      const unsent = Object.entries(drafts).some(([cc, d]) => {
        const now = submissionText(submissionFrom(d, packFor(cc)));
        return now !== opened[cc] && now !== sentText[cc];
      });
      if (unsent) event.preventDefault();
    };
    addEventListener('beforeunload', guard);
    return () => removeEventListener('beforeunload', guard);
  });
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
    <p class="vh" role="status" aria-live="polite">{announcement}</p>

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
      <div class="field">
        <span class="label" id="packs-so-far">{p.packsSoFar}</span>
        <div class="chips" role="group" aria-labelledby="packs-so-far">
          {#each packCountries as country (country.code)}
            <button type="button" class="chip" aria-pressed={picked === country.code} onclick={() => choose(country.code)}>{country.name}</button>
          {/each}
        </div>
      </div>
    </div>

    {#if draft}
      <div class="pack" bind:this={packEl} transition:disclose={{ duration: 380 }}>
        {#key shownCc}
          <p class="status">{statusLine}</p>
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
              <p class="problem" id="pack-name-problem" transition:disclose>{p.nameMissing}</p>
            {/if}
          </div>

          {#each [['caveat', p.caveat, p.caveatHint, p.caveatMissing], ['markerNote', p.markerNote, p.markerNoteHint, p.markerNoteMissing], ['sources', p.sources, p.sourcesHint, p.sourcesMissing]] as const as [field, label, hint, missing] (field)}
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
                <p class="problem" id={`pack-${field}-problem`} transition:disclose>{missing}</p>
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
                    <div class="label-row">
                      <label class="label" for={`${step.id}-title`}>{p.titleLabel}</label>
                      {#if state !== 'kept'}
                        <span class="tag-line" transition:crossfade={{ duration: 150 }}>
                          <span class="tag">{state === 'new' ? p.added : p.changed}</span>
                          {#if state === 'changed'}
                            <button type="button" class="restore" aria-label={fill(p.restoreLabel, { n: index + 1 })} onclick={() => restoreStep(step)}>{p.restore}</button>
                          {/if}
                        </span>
                      {/if}
                    </div>
                    <div class="grow">
                      <textarea
                        id={`${step.id}-title`}
                        class="title"
                        rows="1"
                        bind:value={step.title}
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
                    <label class="label note-label" for={`${step.id}-notes`}>{p.note}</label>
                    <div class="grow">
                      <textarea
                        id={`${step.id}-notes`}
                        class="notes"
                        rows="1"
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
                </div>
              </li>
            {/each}
          </ol>
          {#if invalid('steps')}
            <p class="problem" id="steps-problem" transition:disclose>{p.noSteps}</p>
          {/if}

          <button
            type="button"
            class="add"
            bind:this={addButton}
            onclick={addStep}
            data-problem={invalid('steps') ? '' : undefined}
            aria-describedby={invalid('steps') ? 'steps-problem' : undefined}
          >
            <Mark name="plus" size="1.25rem" />
            {p.addStep}
          </button>

          <div class="send-bar">
            <div class="bar-state">
              {#if removed && removed.cc === draft.cc}
                <span class="bar-slot" transition:crossfade={{ duration: 150 }}>
                  {#key removed.step.id}
                    <span class="bar-text" aria-hidden="true" transition:crossfade={{ duration: 150 }}>{fill(p.removed, { n: removed.n })}</span>
                  {/key}
                  <button type="button" class="undo" onclick={undoRemove}>{p.undo}</button>
                </span>
              {:else}
                <span class="bar-slot" transition:crossfade={{ duration: 150 }}>
                  {#key edits}
                    <span class="bar-text tnum" transition:crossfade={{ duration: 150 }}>{plural(p.edits, edits)}</span>
                  {/key}
                </span>
              {/if}
            </div>
            <button type="button" class="secondary to-send" onclick={toSend}>
              {p.send}
              <Mark name="arrowDown" size="1.1em" />
            </button>
          </div>

          <section class="send" aria-labelledby="send-heading">
            <div class="section-head">
              <h2 id="send-heading" tabindex="-1" bind:this={sendHeading}>{p.send}</h2>
              <StripeRule />
            </div>
            <p class="send-intro">{p.sendIntro}</p>
            {#if summary}
              <div class="summary" transition:disclose>
                <p>{summary}</p>
                {#if Object.keys(problems.fields).length === 0}
                  <ul>
                    {#each problems.schema as line (line)}<li>{line}</li>{/each}
                  </ul>
                {/if}
              </div>
            {/if}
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
                  <div class="result" transition:disclose>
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
                  <div class="result" transition:disclose>
                    <p>{fill(p.emailDone, { file: packFileName(draft.cc), address: SUPPORT_ADDRESS })} <a href={emailed[draft.cc]}>{p.emailAgain}</a></p>
                  </div>
                {/if}
              </div>
            </div>
          </section>
        {/key}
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
    --label-line: 1.5rem;
    max-width: 48rem;
    margin: 0 auto;
    padding: clamp(2rem, 6vh, 3.5rem) clamp(1rem, 4vw, 2.5rem) clamp(4rem, 12vh, 8rem);
  }

  /* No one-word last lines in running text. */
  .intro,
  .packs p {
    text-wrap: pretty;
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
    height: var(--target);
    padding-block: 0;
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

  /* The country menu, and beside it the countries that already have a pack,
     on one line where both fit. Both fields carry a label of the same height,
     so the chips sit level with the menu. */
  .pick {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    gap: 1.25rem 1.5rem;
    align-items: start;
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
     Centred on the title field's 44px line, under the field's label line. */
  .box {
    display: grid;
    width: 2rem;
    height: 2rem;
    margin-top: calc(var(--label-line) + (var(--target) - 2rem) / 2);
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
    gap: 0.25rem;
    min-width: 0;
  }

  /* The field's label, with the step's state at the other end of the same
     line, so the tag stays with the title at any width. */
  .label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    height: 1.25rem;
  }

  .row-fields .label {
    font-size: 0.8125rem;
    line-height: 1.25rem;
  }

  .note-label {
    margin-top: 0.35rem;
  }

  .title {
    font-weight: var(--weight-bold);
  }

  .notes {
    font-size: 0.9375rem;
    color: var(--text-2);
  }

  .controls {
    display: flex;
    align-self: start;
    margin-top: var(--label-line);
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

  .tag-line {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.8125rem;
    line-height: 1.25rem;
  }

  .tag {
    font-weight: var(--weight-medium);
    color: var(--text-2);
  }

  /* Small text buttons on a 20px line, each with a 44px target drawn round
     it rather than a 44px line in every row. */
  .restore,
  .undo {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-bold);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .restore::before,
  .undo::before {
    content: '';
    position: absolute;
    inset: calc((1.25rem - var(--target)) / 2) -0.5rem;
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

  /* The pack's own bar: how many edits it holds, and the way down to Send.
     Sticky inside the pack, so it rides at the foot of the window while the
     steps scroll and settles in its own place above Send when Send comes
     into view. It arrives by fading in once the pack has opened. Opaque with
     an edge, no shadow, like the site's bar. */
  .send-bar {
    position: sticky;
    bottom: calc(var(--footer-h) + 0.75rem);
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 1.5rem;
    padding: 0.5rem 0.5rem 0.5rem 1rem;
    background: var(--surface);
    border: 1px solid var(--outline);
    border-radius: var(--r-block);
    animation: bar-in var(--dur-med) var(--ease-out) var(--dur-slow) both;
  }

  @keyframes bar-in {
    from {
      opacity: 0;
      translate: 0 0.5rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .send-bar {
      animation-name: bar-fade;
    }

    @keyframes bar-fade {
      from {
        opacity: 0;
      }
    }
  }

  .bar-state,
  .bar-slot {
    display: grid;
    align-items: center;
  }

  .bar-state > *,
  .bar-slot > .bar-text {
    grid-area: 1 / 1;
  }

  .bar-slot:has(.undo) {
    grid-template-columns: auto auto;
    justify-content: start;
    column-gap: 0.75rem;
  }

  .bar-text {
    font-size: 0.9375rem;
    color: var(--text-2);
  }

  .bar-slot .undo {
    grid-column: 2;
    font-size: 0.9375rem;
  }

  .to-send {
    height: var(--target);
    padding-block: 0;
  }

  .to-send :global(.mark) {
    vertical-align: 0;
  }

  /* The countries that have a pack, as the site's own chips: capsules with
     an edge. The one open is filled. */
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

  .send-intro {
    margin: -0.5rem 0 1.5rem;
    color: var(--text-2);
    max-width: 62ch;
  }

  .section-head h2:focus {
    outline: none;
  }

  .section-head h2:focus-visible {
    outline: 2px solid var(--accent-2);
  }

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
    margin: 0 0 1.5rem;
  }

  .summary p {
    font-weight: var(--weight-bold);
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
      margin: 0.25rem 0 0 -0.6rem;
    }
  }

  /* On a phone the site's fixed bar is two rows, about 130px of an 844px
     screen, and on this page it would sit over the field being written. Here
     it stays at the foot of the document instead, and the pack's own bar
     takes the bottom of the window. */
  @media (max-width: 40rem) {
    :global(body:has(.packs) .bar) {
      position: static;
    }

    :global(body:has(.packs)) {
      padding-bottom: 0;
    }

    .send-bar {
      bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
    }
  }

  /* A focused field never ends up under the pack's bar: the browser keeps
     this much room when it scrolls one into view. */
  :global(html:has(.send-bar)) {
    scroll-padding-bottom: calc(var(--footer-h) + 6rem);
  }

  @media (max-width: 40rem) {
    :global(html:has(.send-bar)) {
      scroll-padding-bottom: 6rem;
    }
  }
</style>
