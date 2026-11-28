# Journal screenshots

The landing tour, hero and guide were captured from Journal commit
`707dd682be4de236e6b1cb77b17b5a073aabb4e1`. Both languages use the built-in
demo journal with its clock set to 9 October 2026. Each capture starts in a
fresh Chromium profile.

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
corners so the landing page's background shows through.
