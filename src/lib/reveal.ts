/** The page's two arrivals: a picture uncovered from its top edge (`.wipe`)
 * and an act's stripe rule drawn from the left (`.rule`). What each looks
 * like is in base.css; this only decides when.
 *
 * On a clock rather than scrubbed by the scroll. Scrubbed, a card was half
 * uncovered for as long as a reader paused there, and on a tall window it was
 * finished before it had properly come into view.
 *
 * It adds movement and never anything else. With this file blocked, never
 * loaded or broken, everything it would have touched is already drawn.
 */
export function startReveals(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  if (!('IntersectionObserver' in window)) return () => {};

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        /* Once each: a reveal is an arrival, not a state that tracks the
           scrollbar. */
        (entry.target as HTMLElement).dataset.reveal = 'in';
        observer.unobserve(entry.target);
      }
    },
    /* Less the bar at the foot of the window, which covers what is behind it. */
    { threshold: 0.25, rootMargin: '0px 0px -72px 0px' },
  );

  for (const item of document.querySelectorAll<HTMLElement>('main .wipe, main .rule')) {
    /* Only what is still below the fold. Hiding something that is already on
       screen so it can come back in is a flash in the face of somebody who
       was reading it, and this file runs after the page has painted. */
    if (item.getBoundingClientRect().top < window.innerHeight) continue;
    item.dataset.reveal = 'pending';
    observer.observe(item);
  }

  return () => observer.disconnect();
}
