import { beforeNavigate } from '$app/navigation';

/** Asks before somebody leaves a form with answers they have not sent.
 *
 * The browser asks, in its own words, on a reload or a closed tab. A link
 * inside this site never unloads the page, so the browser is not consulted
 * and the answers used to vanish without a word; here such a link is turned
 * into an ordinary page load, which gets the same question.
 *
 * Call while a component is being set up. */
export function guardUnsent(unsent: () => boolean): void {
  beforeNavigate((navigation) => {
    if (!unsent()) return;
    navigation.cancel();
    if (!navigation.willUnload && navigation.to) location.href = navigation.to.url.href;
  });
}
