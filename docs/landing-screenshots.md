# Journal screenshots

The tour, Features crops, guide and hero are the Journal's screenshots, not
this repository's. The Journal shoots them from its demo build in every pull
request into its main and commits them to its `site-screens/` folder, which
mirrors this repository's paths; its `site-screens/README.md` says how they
are shot and what they show.

`npm run screens` copies them into `static/screens/`, `static/guide/` and
`static/splash/`, from the Journal's latest stable release. Those paths are
gitignored. `LandingPage.svelte` shows only some rows of each shot, cut in an
empty band per language: check `LEADS` and `CELLS` there after a new release. Run it once after `npm ci`, and again to pick up a newer release.
Set `APP_REF` to take them from another Journal tag or branch, and `GH_TOKEN`
if GitHub's unauthenticated rate limit gets in the way.

Every job in `.github/workflows/deploy.yml` runs it before building, and the
Journal's release workflow starts that deploy after each stable release, so
the published site always shows the version people can install.
