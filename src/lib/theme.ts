/** Theme choice, mirrored by the pre-paint script in src/app.html. That script
    is inline and cannot import from here, so the key and the two stored values
    are written out twice and have to change together. */
const THEME_KEY = 'gd-landing-theme';

/** `system` is the absence of a choice: it stores nothing, stamps nothing, and
    leaves `prefers-color-scheme` in charge through base.css. */
export const THEME_CHOICES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export function readThemeChoice(): ThemeChoice {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

export function applyThemeChoice(choice: ThemeChoice): void {
  if (choice === 'system') {
    localStorage.removeItem(THEME_KEY);
    delete document.documentElement.dataset.theme;
  } else {
    localStorage.setItem(THEME_KEY, choice);
    document.documentElement.dataset.theme = choice;
  }
}

export type Theme = 'light' | 'dark';

/** The theme the page is painted in right now, chosen or the system's. */
export function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Fetches and decodes the pictures only the other theme shows. They are lazy
    and not displayed, so without this the swap paints a hole where the
    splash's phone was until the file arrives. Called when a pointer or the
    focus reaches the control, so the click itself rarely waits. */
export function prepareTheme(): Promise<unknown> {
  const pictures = [...document.querySelectorAll<HTMLImageElement>('img[data-themed]')];
  return Promise.all(
    pictures.map((picture) => {
      picture.loading = 'eager';
      return picture.decode().catch(() => {});
    }),
  );
}

/** How long a click waits for those pictures before the page swaps anyway. */
const PICTURE_WAIT_MS = 400;

/** The last theme asked for. A press can overtake an earlier one that is still
    waiting for its pictures, and the last press is the one that counts. */
let wanted: Theme | null = null;
let swaps = 0;

/** Changes the theme as one crossfade of the whole page.
 *
 * Every element's own transition is off while the new page is captured
 * (`data-theme-swap` in base.css), except the control's thumb and labels.
 * Without that the page's colours changed in one frame while the buttons
 * eased over 150ms, so for a few frames a label sat on the other theme's
 * fill. */
export async function switchTheme(next: Theme): Promise<void> {
  wanted = next;
  /* Kept before the wait below, so leaving the page during it loses nothing. */
  localStorage.setItem(THEME_KEY, next);
  if (next === currentTheme()) {
    applyThemeChoice(next);
    return;
  }
  await Promise.race([
    prepareTheme(),
    new Promise((resolve) => setTimeout(resolve, PICTURE_WAIT_MS)),
  ]);
  if (wanted !== next || next === currentTheme()) return;
  const swap = ++swaps;
  const root = document.documentElement;
  root.dataset.themeSwap = '';
  try {
    if (document.startViewTransition) {
      await document.startViewTransition(() => applyThemeChoice(wanted ?? next)).finished;
    } else {
      applyThemeChoice(next);
      /* Read once, so the new colours are settled before transitions return. */
      void root.offsetHeight;
    }
  } finally {
    if (swap === swaps) delete root.dataset.themeSwap;
  }
}
