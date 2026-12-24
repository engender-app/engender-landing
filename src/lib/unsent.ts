import { beforeNavigate } from '$app/navigation';

/** Asks before somebody leaves a form with answers they have not sent.
 *
 * The browser asks, in its own words, on a reload or a closed tab. A link
 * inside this site never unloads the page, so the browser is not consulted
 * and the answers used to vanish without a word; here every link is turned
 * into an ordinary page load, which gets the same question. That includes the
 * links that would have unloaded the page anyway: cancelling one stops the
 * click itself, so without the page load it would do nothing.
 *
 * Call while a component is being set up. */
export function guardUnsent(unsent: () => boolean): void {
  beforeNavigate((navigation) => {
    if (!unsent()) return;
    navigation.cancel();
    const to = navigation.to?.url.href;
    if (!to) return;
    const leave = () => (location.href = to);
    /* A cancelled Back is undone by going forward again, a moment later, and
       that would cancel a page load started here. */
    if (navigation.type === 'popstate') addEventListener('popstate', leave, { once: true });
    else leave();
  });
}
