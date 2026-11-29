# Journal screenshots

The Today screenshots in the tour, hero and guide come from Journal commit
`5cb93d677` (tour and hero) and `d52f37acc2786ed73248cf17b83f2a514cd56ef1` (guide). They show the built-in demo on
12 October 2026, with a 42-minute binder timer and a dose logged that evening. The tour and
hero switch the dose panel off; the guide keeps both.
The other screenshots come from `707dd682be4de236e6b1cb77b17b5a073aabb4e1`,
using 9 October 2026. Both languages use fresh Chromium profiles.

Build the Journal with its demo controls and serve it locally from the Journal
checkout:

```sh
npm ci
VITE_DEMO=1 npm run build
node --input-type=module -e 'import { serveBuild } from "./tests/serve-build.mjs"; await serveBuild(process.cwd(), { port: 5199 });'
```

From this checkout, with Chromium, `cwebp` and ImageMagick installed:

```sh
node scripts/capture-landing-screens.mjs http://localhost:5199
node scripts/capture-guide-screens.mjs http://localhost:5199
npm test
```

Set `CHROMIUM_PATH` if Chromium is installed somewhere other than
`/usr/bin/chromium-browser`. The tour uses 864 × 1536 WebPs. The guide and
hero use the Journal's 390 × 844 phone frame. The hero copy has transparent
corners so the landing page's background shows through. It comes in light and dark.
