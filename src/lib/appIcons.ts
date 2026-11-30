/** The icons the Journal draws for the areas the Features cells name, copied
    path for path from its src/lib/components/icons.ts at v111 (28632cd7f).
    Each is the one the app puts on that area's row in the More hub, or on its
    tab for Journal and Look back, and on the Care row for the clinician
    summary, which has no hub row of its own. A 24-unit grid, stroked at 2 in
    the current colour, as the app renders them. Copy them across again when
    the app redraws one. */
export const APP_ICONS = {
  calendar: '<rect x="4" y="5.6" width="16" height="14.4" rx="2"/><path d="M8.5 4v3.2M15.5 4v3.2"/><path d="M4 10.6h16"/>',
  stats: '<path d="M4.8 19.6V7.6M11.8 19.6V3.6M18.8 19.6V5.6"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/>',
  clipboard:
    '<path d="M8.5 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1.5"/><rect x="8.5" y="3" width="7" height="4" rx="1"/><path d="M12 11v6M9 14h6"/>',
  hanger: '<path d="M9.8 5.1a2.2 2.2 0 1 1 3.2 2L12 7.8v1.2"/><path d="M12 9 3.4 16.6a1.3 1.3 0 0 0 .8 2.4h15.6a1.3 1.3 0 0 0 .8-2.4z"/>',
  summit: '<path d="M3 20 10 9l3.2 5 2.3-3L21 20z"/><path d="M10 9V3.5h5l-1.4 1.75L15 7h-5"/>',
  waveform: '<path d="M4.5 10.5v3M8.25 7.5v9M12 4v16M15.75 6.5v11M19.5 9.5v5"/>',
  share:
    '<circle cx="5.26" cy="12" r="2.5"/><circle cx="17.26" cy="6" r="2.5"/><circle cx="17.26" cy="18" r="2.5"/><path d="m7.56 10.8 7.4-3.6M7.56 13.2l7.4 3.6"/>',
} as const;

export type AppIcon = keyof typeof APP_ICONS;

const INKS = ['#101820', '#FFFFFF'];

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [bright, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (bright + 0.05) / (dark + 0.05);
};

/** What a glyph is drawn in on a block of `fill`: #101820 or white, whichever
    measures higher, which is the app's rule for ink on a stripe. */
export function inkOn(fill: string): string {
  return contrast(INKS[0], fill) >= contrast(INKS[1], fill) ? INKS[0] : INKS[1];
}
