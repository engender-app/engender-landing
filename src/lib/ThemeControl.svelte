<script lang="ts">
  import { onMount } from 'svelte';
  import { messages, type Locale } from '$lib/site';
  import { currentTheme, prepareTheme, switchTheme, type Theme } from '$lib/theme';

  let { locale }: { locale: Locale } = $props();

  const m = $derived(messages[locale]);

  /* Which half is pressed, for assistive technology only. Where the thumb sits
     and which label is bold come from base.css, off the same cascade that
     picks the paper, so a visitor on a dark system never sees the control
     start on Light and correct itself when the script arrives. Unknown until
     mount, because the prerendered page cannot know it. */
  let theme = $state<Theme | null>(null);

  onMount(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const read = () => (theme = currentTheme());
    read();
    /* With no choice stored the page follows the system while it is open, and
       so does this. */
    system.addEventListener('change', read);
    return () => system.removeEventListener('change', read);
  });

  /* Two buttons and not one switch: a press on the word that is already the
     theme must do nothing, and one switch flipped whichever word was
     pressed. */
  async function choose(next: Theme, pressed: HTMLButtonElement) {
    theme = next;
    await switchTheme(next);
    /* On a phone only the other theme's button is drawn, so the one just
       pressed is gone. Whoever pressed it from a keyboard stays here. */
    if (!pressed.checkVisibility()) {
      pressed.parentElement?.querySelector<HTMLButtonElement>('[aria-pressed="false"]')?.focus();
    }
  }
</script>

{#snippet option(value: Theme, label: string)}
  <button
    type="button"
    class="switch-option"
    aria-pressed={theme === null ? undefined : theme === value}
    onpointerenter={prepareTheme}
    onfocus={prepareTheme}
    onclick={(event) => choose(value, event.currentTarget)}
  >
    <svg class="option-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {#if value === 'light'}
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      {:else}
        <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z" />
      {/if}
    </svg>
    <span class="option-word">{label}</span>
  </button>
{/snippet}

<div class="control theme-control">
  <div class="switch" role="group" aria-label={m.themeLabel}>
    {@render option('light', m.themeLight)}
    {@render option('dark', m.themeDark)}
    <span class="switch-thumb" aria-hidden="true"></span>
  </div>
</div>
