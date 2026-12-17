/** The icons the Journal draws for the areas the Features cells name, copied
    path for path from its src/lib/components/icons.ts at v111 (28632cd7f).
    Each is the one the app puts on that area's row in the More hub, or on its
    tab for Journal and Look back. The clinician summary has no hub row of its
    own, so it takes the icon of its row on the Meds screen. A 24-unit grid,
    stroked at 2, as the app renders them. Copy them across again when the app
    redraws one.

    globe, download and eye are the hero's and the demo link's marks, taken
    from the same file at v130 (7bd1a4eaa): the app's own icons for the web,
    for installing and for looking, in place of marks drawn for this site.

    plus, chevronDown, arrowUp, trash and mail are the packs page's controls,
    from the same file at v150 (8d6d9ba1e). arrowDown is arrowUp turned over,
    since the app draws no down arrow of its own. */
export const APP_ICONS = {
  calendar: '<rect x="4" y="5.6" width="16" height="14.4" rx="2"/><path d="M8.5 4v3.2M15.5 4v3.2"/><path d="M4 10.6h16"/>',
  stats: '<path d="M4.8 19.6V7.6M11.8 19.6V3.6M18.8 19.6V5.6"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/>',
  clipboard:
    '<path d="M8.5 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1.5"/><rect x="8.5" y="3" width="7" height="4" rx="1"/><path d="M12 11v6M9 14h6"/>',
  hanger: '<path d="M9.8 5.1a2.2 2.2 0 1 1 3.2 2L12 7.8v1.2"/><path d="M12 9 3.4 16.6a1.3 1.3 0 0 0 .8 2.4h15.6a1.3 1.3 0 0 0 .8-2.4z"/>',
  summit: '<path d="M3 20 10 9l3.2 5 2.3-3L21 20z"/><path d="M10 9V3.5h5l-1.4 1.75L15 7h-5"/>',
  waveform: '<path d="M4.5 10.5v3M8.25 7.5v9M12 4v16M15.75 6.5v11M19.5 9.5v5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18"/>',
  download: '<path d="M12 1.79v12M7 8.79l5 5 5-5"/><path d="M5 19.79h14"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowUp: '<path d="M12 20.03V6.03M5 13.03l7-7 7 7"/>',
  arrowDown: '<path d="M12 3.97v14M5 10.97l7 7 7-7"/>',
  trash: '<path d="M4 7h16M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><path d="M6 7l1 13a2 2 0 0 0 2 1.8h6A2 2 0 0 0 17 20l1-13"/><path d="M10 11.5v5M14 11.5v5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7.5 7.4 5a2 2 0 0 0 2.2 0l7.4-5"/>',
  share:
    '<circle cx="5.26" cy="12" r="2.5"/><circle cx="17.26" cy="6" r="2.5"/><circle cx="17.26" cy="18" r="2.5"/><path d="m7.56 10.8 7.4-3.6M7.56 13.2l7.4 3.6"/>',
} as const;

export type AppIcon = keyof typeof APP_ICONS;
