# Guide copy, English: Steps

Source copy for the Guide's Steps chapter, one of the four groups on the app's
Transition tab, written by guide ticket 04. A reference for somebody using the
app, so it names what is on the screen and what it does, and stops.

**What is copy and what is not.** Same rule as `landing.md` and `privacy.md`:
everything inside a blockquote is the copy, everything outside one is commentary,
and the italic marker above a blockquote says whether it may be published
(docs/adr/0001). The catalogue carries the rendered strings under
`guide.chapters.steps.sections`.

**Sources.** The Journal's `SCREENS.md` ("The Transition door's four groups" and
the Steps table), `CONTEXT.md` ("Milestone", "Era", "Tryout", "Felt-sense entry",
"Voice benchmark", "Wear session", "Roadmap track", "Roadmap goal", "Country
pack", "Time-capsule letter"), `PRODUCT.md` and the English catalogue for on-
screen labels. `docs/ui-copy.md`'s never-list holds: nothing here interprets a
value, calls a number good or bad, or suggests a dose.

**Health, Steps, Support and Media, not Body, Health, Transition and Practice.**
The ticket was written against an older More hub. The Journal now calls the fourth
tab Transition and groups it into these four (`hubRows.ts`). Body closed when
measurements moved into Health; wear, hair removal and voice went to Steps; Safe
space and the resource directory went to Support; photos got Media. The effects
timeline is now changes you've noticed, on Care, and presentations are modes in
Settings, so neither has a place here. The routes follow the app's groups.

**Left out on purpose.** The voice pitch ranges (ADR-0059), the benchmark's
quality floor, the reasons tucking and compression get no duration cue (ADR-0064),
and the roadmap's individual Polish goals, which belong to the app.

**Rechecked 2026-11-11.** The chapter below was checked against the Journal's
`functional-audit` branch, the 1.0.0 candidate: its catalogues, routes and
`CHANGELOG.md`. Where the notes above describe an older app, the chapter is
what is current.

---

## The chapter

### Transition steps

*Gate: shipped.*

> Transition is the third group. Transition steps starts with the Social and presentation set. Its + adds the Polish legal steps, the court procedure for changing the sex marker, or categories and steps of your own. A set's menu removes it.
>
> Tick a step when it is done, mark it not my path, or hide it. Steps can be done in any order. After the ruling, Name and document changes tracks each institution you need to update: submitted, waiting, done.
>
> The legal steps describe the procedure and never say what to do in your own case. They show when they were last checked against their sources.

### Milestones and eras

*Gate: shipped.*

> A milestone is a day that mattered, or will. One ahead counts down, and one behind you comes back each year.
>
> Eras are stretches of time you name yourself. They show as bands behind your milestones, and Look back can use one as its stretch.

### Tryouts

*Gate: shipped.*

> A tryout is something you are trying: a name, pronouns, a style or makeup. Note how it feels as often as you like. Several can run at once, and you can adopt one that sticks.

### Voice

*Gate: shipped.*

> A benchmark is the same passage and the same three vowels every time, so takes months apart can be compared. It shows figures such as pitch and gives no verdict on your voice.
