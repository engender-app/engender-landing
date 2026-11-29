# Landing copy, English

Source copy for the English site, rewritten for engender by redesign ticket 02
against `.agents/product-marketing.md` v10. Written before the visual redesign
(ticket 03), so the design serves this rather than this being cut to fit a layout.

**The doctrine changed with v10.** Copy is written from the Journal repository's
specification as true: `PRODUCT.md` for product truth, `SCREENS.md` for what each
surface does, `docs/ui-copy.md` for how the app talks. Nothing here audits the
implementation, checks a store listing or tracks release stages. The only sentences
still barred are on the never-list at the end of the marketing context.

**What is copy and what is not.** Everything inside a blockquote is the copy itself.
Everything outside one is commentary: rationale and handoffs. The rendering tickets
can take the blockquotes alone and lose nothing they need.

**Gate markers.** The mechanics stay, because the tests read them: everything inside
a blockquote is copy, and the italic marker above it says whether it renders. Under
the v10 doctrine nearly every marker reads `Gate: shipped`. The exceptions below
wait on a decision rather than on a release, and each says which.

**Register decisions this file owes the rest of the site.**

The project speaks as one person, in the first person singular. Nothing on the site
names that person. The frame itself may be stated plainly: one trans person wrote this
for other trans people. Ticket 10 puts it in three places, the hero's supporting
line, the promise strip and the Support section, and nowhere else. Elsewhere the
copy shows who wrote it by knowing things, not by claiming to.

engender is the app; your journal, lowercase, is the thing it holds. The rename
settled the old two-senses problem, and every page uses the words in those senses.
The action's wording is fixed: "Start today" since tester-report-02 ticket 06, "Start journal" before it.

The app's screens say scale, so this site says scale, and never dimension or axis.

engender is lowercase everywhere, including at the start of a sentence
(Alicja, 2026-09-22, reversing the camel case below).

---

## Product overview

### Hero

*Gate: shipped.*

**Headline**

> Small entries. Big picture.

Alicja's own line, 2026-11-24, and not to be reworded. It replaced her
2026-11-11 line "Whether you know your gender or not, it's time to understand it."
(Journal tester-report-02 ticket 06), whose "whether or not" clause read as
condescending and whose "it's time" as urgency. That line replaced "Your
transition, in one place, on your own device." The English and the Polish
(„Czas lepiej zrozumieć swój gender.”) are written from the same meaning and
are not translations of each other. The person does the understanding: the app
shows, and nothing on the page has it interpret.

An earlier draft of that ticket read "Learn about your gender from your own
entries." She rejected it: it describes the mechanism and gives nobody a reason
to care. Do not return to it. The tester's story the lead grew from stays off
the page until he agrees to it.

Before that, ticket 10 replaced "A transition tracker with a journal at its heart", which
told a first-time reader what kind of thing this is before telling them what it
would do for them. The headline states the scope and where it lives; the
supporting line carries the breadth, the three things it does not have and who
wrote it, so all four messages are on the first screen.

**The definition**

*Gate: shipped. The v10 decision: the landing page explains the word, as a
dictionary entry with phonetics, and says the pun out loud rather than winking.
Ticket 03 designs the shape; this is the text.*

> **engender** v. /ɪnˈdʒɛndə/
> to cause or give rise to a feeling, situation or condition.

The entry is the standard dictionary sense, unedited, because the reader completing
the thought themselves is the whole trick. No line after it explains the joke.

**The headword is set in the product's own casing** (Alicja's decision,
2026-08-28, and her reversal of it on 2026-09-22). For four weeks that casing
was `enGender`, which made the entry the pun rather than a clue to it: a
dictionary page for a word that is also the thing being described. The name is
lowercase now, site-wide, so the headword reads `engender` - the verb, with the
reader left to notice that the app's name is the same word. It is the same word
either way and the sense is untouched, so nothing about the claim changes; what
changes is whether the page says the joke or waits to be caught, and it waits.

**Set as an entry rather than as a sentence** (Alicja's decision, 2026-08-27,
during ticket 03). The headword takes its own line and everything the entry knows
about it sits under it, which is how a printed entry is set and which the first
draft's run-on line could not do: the sense wrapped back under the headword and
collided with it. The part of speech is abbreviated the way a dictionary
abbreviates it, `v.` here and `czas.` in Polish, so the line under the headword
reads as an entry's own furniture rather than as the start of a sentence. The
words of the sense itself are unchanged.

`messages/*.json` carries the four parts separately - headword, grammar,
phonetics, sense - because the design sets them on different lines and a renderer
splitting one string on its punctuation would be the renderer deciding the
copy's shape.

**Subheadline**

> engender helps you understand your gender by giving time and context to your feelings.
> Keep a diary and track your gender with either proposed or custom-made scales. After a while, check out the statistics and learn
> something new about your gender!

Since 2026-11-25 it opens with "engender helps you understand your gender by"
(Alicja), and the store's full description opens with the same sentence.

Since tester-report-02 ticket 06 the supporting line is the mechanism behind
the headline and nothing else: mark, look back, see. The scales it names are
euphoria and dysphoria (Alicja, 2026-11-11), not masculinity and femininity.
"You'll see what no single day shows" is a fact about a month of entries, not
a promise about what they mean. The breadth list, "No account, no server, no
price" and "By trans people, for trans people" left the line; the tagline
under it and the promise strip carry them on the first screen.

Ticket 10's line was "Journal, stats, HRT, surgeries, tryouts, eras, voice
practice and a summary to hand your clinician. No account, no server, no
price. By trans people, for trans people."

"HRT" is not the app's word (it says medication, regimen, dose). It is the word
people search with, and the marketing context says to meet them there.

**Tagline**

> Free. No account. 100% local.

The cue beside the action (tester-report-02 ticket 06, 2026-11-11): the three
things a trans reader checks before pressing anything. "100% local" is
Alicja's wording, chosen over "Your journal stays on your device." It
replaced her 2026-09-29 line "Open source and free forever."; the first
promise cell still says free for good and names the licence. It sits on the
field under the supporting line.

**Primary action**

"Start today" (tester-report-02 ticket 06, 2026-11-11; "Start journal"
until then). It answers the headline's "it's time", and it is true for someone
coming back as well as someone new. It is on the page, and the Acquisition
section below says what it links to and why nothing else on the page competes
with it. Only the label changed. Commentary, comments and tests across this
repository still refer to the action by its name, Start journal, and its
message key is still `startJournal`.

### The promise strip

*Gate: shipped.*

Four cells under Start journal and the channel badges, so the whole argument is
read before the first section heading. The cells are not headings, because they
are not sections.

> **Free, for good.** No price, no plan, no ads. The app is available at GPLv3 license.
> It's also open source, which means you'll never see an ad or a paid subscription here.

> **Nothing to sell.** The app has no backend or a concept of an account. Your journal
> is stored solely on your device, encrypted. You don't have to trust anyone not to sell
> your most intimate data - I cannot sell what I do not have.

> **All of it, in one place.** Journal, stats, HRT, surgeries, tryouts, eras, voice
> practice and a printable summary for your clinician.

> **By trans people, for trans people.** The app is made by one trans person from
> Warsaw, Poland. There is no company or corporation behind it.

"I cannot sell what I do not have" states the mechanism instead of promising
anything, which is how the objections table in the marketing context answers the
same worry.

### What this is

*Gate: shipped.*

> engender is where you keep your transition: how you feel from day to day, what HRT you
> take, what you are trying out (such as a name or pronouns), what is coming up
> (surgeries, appointments) and what has already happened (milestones, eras). It is a
> journal first. Around it are several modules focused on various aspects of a gender
> transition.
>
> Nothing in it decides anything about you. You name your own scales and pick what to
> track, and the app will never judge you for anything. engender knows, that every
> transition is different - that's why in settings you can set which features/modules
> are of interest for you and which can be hidden.
>
> It is free software: there is no price, no plan and nothing to upsell, and the
> licence keeps it that way.

The first paragraph answers "is this for me" rather than repeating the hero. The
third drops the one-trans-person sentence, which now sits in the strip directly
above.

### Where it stands on privacy

*Gate: shipped. The full page is `privacy.md` and this is only the handoff to it.*

> Your journal stays on your device. There is no engender account, no server, and no
> copy of your entries anywhere but where you put them. I cannot read your journal, but
> I also cannot recover it.
>
> On your device it is encrypted, and you choose what opens it: a passphrase, a PIN,
> your fingerprint or face, or the device's own lock. On Android the app does not even
> ask for internet permission. In a browser, the web host sees the app being loaded
> and checking for updates, and nothing of what you write.
>
> If you would rather not rely on my server at all, you can host the app yourself: every
> release publishes it as a bundle you can serve from your own server.

Conclusion first, mechanism second, the limit in the same breath. The Android
line is checkable by anyone: the Journal's `AndroidManifest.xml` declares no
`INTERNET` permission, so the Play listing's permission list shows its absence.
The web line names the service worker's update checks, because the host does see
those. The self-hosting line follows Journal phase-13 self-hosting ticket 01
(2026-09-29), and the privacy page carries the detail.

---

## Visual tour

### No screenshot notice

The line saying every screenshot uses invented data, and the short "invented
entries" tags on the captions, were cut by Alicja on 2026-09-29 (ticket 10). The
screenshots still use invented data; the page no longer says so.

### Captions

*Gate: shipped, all nine. Ticket 06 recaptures the screenshots; the captions hold. Ticket 10 added Voice, so the tour after the grid has eight frames and Export stays in its group.*

**Home**

> The greeting, what is coming up, and the parts of the app you pinned there.
> The mood faces log an entry for right now in one action, so on a day when you
> cannot face writing, you can still log something.

**An entry**

> Mood, your scales, tags, a note, photos. Only the mood is required, so a day
> where all you managed was a mood is still a day you logged.

**The month**

> Coloured by mood, or by any scale you choose, with easy browsing by date and search.

**One day, twice**

> Gender can shift through a day, so a day holds as many entries as it needs and
> stamps each one with its time. The day's own colour is their average.

**Search**

> Search your notes and your tags as you type.

**Six months of one scale**

> Every scale gets its own chart and its own average over however many days you pick.

**Milestones**

> Dated days that matter, in order. The ones ahead count down. The ones behind come back
> each year as a reminder of good times.

**Voice**

> The same passage recorded today and a month ago, side by side. Pitch, resonance and
> speaking rate describe each take.

**Export**

> Export packs everything into one backup, encrypted with a password you choose.

---

## Feature summary

The grid follows the order Alicja gave on 2026-09-29 (ticket 10): what a reader
came looking for, rather than the app's own Health / Steps / Support / Media map.
The screenshot tour follows it, then one paragraph for the rest.

### Features

*Gate: shipped.*

> **Journal** How today felt. A mood, a note, your own scales, tags, photos, a voice
> memo, and where in your body dysphoria or euphoria sat. The mood is the only part you
> need.

> **Look back** Whether anything is changing is hard to see day to day. Looking at a few
> months on one chart, everything is much more obvious. Look back is just for that - it
> lets you take an analytical look at your gender in order to understand it better.
> Charts allow you to notice correlations such as how your dysphoria levels change
> depending on various factors.

> **HRT** Your medication schedule with the next dose and how much is left,
> doses logged as you take them, reminders you can answer with Taken or Skip,
> and lab results drawn as a chart. The app never suggests a dose or shows a
> reference range.

> **Surgeries** A journal per procedure: consults, the date itself, recovery, and
> photos that stay inside the app rather than in your camera roll.

> **Tryouts** Try a name, a pronoun set, a style or a garment. Give it a start date, log
> how it feels as you go, and close it when you know to either reject it or accept it
> for good.

> **Eras** Name the chapters of your own timeline. They are marked along your timeline
> and milestones, so a reading sits against the era you were in when you wrote it.

> **Voice** Practice, record the same passage each time, and compare with your own
> earlier takes. Pitch, resonance and speaking rate describe the recording without
> grading your voice.

> **Clinician summary** Never forget a thing at your endo appointment again. Show your doses, labs, side effects and noticed changes on one printout, over a range you choose, with only the sections you choose.

Checked against the Journal spec on 2026-09-29. There is a month heat map and no
year one. On this day brings back only good days, from a month, six months and a
year ago. The spec says a dose is skipped in one tap and does not say the same of
logging one. Eras draw along the milestone and stats rails. The Voice card says
"Voice" and "practise" because the screen is practice plus benchmarks, and the
pitch figure may not be presented as a target.

### Also in there

*Gate: shipped.*

> Also in there: search across your notes and tags, milestones with countdowns ahead and
> anniversaries behind, letters that open on a date you choose, a roadmap of the legal
> steps in Poland with room for your own, the offices to update after a name change,
> binder and tucking wear time, hair removal sessions, waiting lists, notes on the
> people you see, what each visit or prescription cost, appointment prep, Safe Space
> with your good days and your own comfort list, a directory of trans organisations and
> helplines you can read offline, one photo library across all of it, and a place for
> referrals and court orders. If you already have a diary in Daylio, it imports.

### Keeping it

*Gate: shipped.*

> **Backups.** Export packs your journal into one file, encrypted with a password you
> choose Import puts it back, either merged into what is here or replacing it.
>
> **Automatic backups.** On Android, an encrypted backup saved weekly or monthly to a
> folder you pick, on the phone or with a cloud provider. The app shows when the last
> one worked and when one failed.
>
> **Coming from Daylio.** Import a Daylio CSV or a Daylio backup. It shows you the
> counts and how the moods will map before it writes anything.
>
> **Plain export.** CSV or JSON. It is not encrypted, so use at your own discretion!
>
> **Backup reminders.** If your last backup is more than 30 days old, the app will
> remind you to make a backup. Can be turned off.

### On your phone

*Gate: shipped.*

> **On Android.** It works offline and never even asks for internet permission, so the
> app has no way to send your journal anywhere.
>
> **Reminders.** Once or repeating, as notifications on your phone. A medication
> reminder opens that drug's dose log, with Taken and Skip on the notification
> itself.
>
> **The daily check-in.** One prompt a day, at a time you choose, skipped on days you have
> already written something.
>
> **Install it.** Add it to your home screen and open it without a browser in the way.
>
> **Works offline.** After the first visit it opens without the network.

### If you need privacy

*Gate: shipped.*

> Choose how to unlock the journal in Privacy and data. The journal can stay fully
> unlocked, but you can also lock it with a PIN, a passphrase or a fingerprint. You can also
> use a disguise function that changes your lock screen, the app icon and its name in
> the app drawer to neutral ones.
>
> **Access.** Use a passphrase, a PIN with a device key, supported biometrics or a
> device-bound key.
>
> **Disguise.** The browser tab says Notes instead of engender. On Android, the
> app takes a neutral name and icon, and the lock screen, widgets and
> notifications stop naming it. Once the journal is unlocked, nothing inside
> changes.
>
> **Locking again.** The journal can lock as soon as you switch away, after one or five
> minutes away, or only when the app restarts.
>
> **Photo metadata.** When you add a photo to the journal, engender saves a copy
> without embedded location or device details.
>
> **Screen capture.** On Android, turn on Block screenshots to stop screenshots and
> screen recording and hide the journal preview in Recents.
>
> **Encryption.** engender encrypts the journal database with a random key and
> uses AES-256-GCM for photos and recordings. Android Keystore protects the journal
> key.

### How it looks

*Gate: shipped.*

> **Sixteen palettes**: trans, nonbinary, genderfluid, bisexual, lesbian, pansexual,
> rainbow, agender, gay men, genderqueer, intersex, asexual, demiboy, demigirl,
> trigender and the Polish flag.
>
> **Two languages.** English and Polish

---

## Acquisition

*Gate: shipped for Start journal, which opens the web Journal. The channel list's
mechanics - names with a status, links as each goes live - are redesign ticket 04's;
this ticket only rewrote the strings around them.*

**The copy for this section is not in this file.** It is in `messages/en.json`, under
`acquisitionIntro`, `startJournal`, `acquisitionAndroid`, `channelStatus` and
`channels`, and it is on the page today. Every other block in this file is copy waiting
for a renderer, so quoting these strings here would leave two copies of a live sentence
to drift apart quietly. What follows is the reasoning the strings cannot carry.

**Start journal** links to `https://journal.engender.app/`, in this tab,
with nothing appended: no campaign parameter, no referral identifier, and neither of
the two choices this origin remembers. It is the only action on the page, and a test
counts the links in `main` rather than trusting anyone to keep it that way.

**The order is an opinion, and the page owns it.** Google Play goes last, and the copy
says it is last for a reason instead of leaving the position to hint. The other three
are alphabetical among themselves, because nothing separates them: the opinion held here
is that all three beat Play, not that any one of them beats the other two.

The reason is the one already on the Play entry. Installing from Play tells Google there
is a trans app on that phone, tied to that account, and no setting in the app touches
it. That is the only difference between the channels a reader has any stake in, which is
why it is the only one the section argues about.

**A channel that is not live renders as its name and a status, never a dead link.**
What flips each one live is redesign ticket 04, reading the Journal repository's
release state. Writing the app as real and a listing as pending are different claims,
and the strings keep them apart: the app exists, the shelf link comes when the shelf
does.

**No badge artwork yet.** Play's brand rules do not allow its badge without a live
listing. When the channels go live, Play and F-Droid use their own artwork under their
own rules, and Aurora and Obtainium get this site's own controls.

**One line each, and none of them is a tutorial.** Every note says the one thing that
changes a reader's decision and stops. How to point Obtainium at a repository is
Obtainium's documentation, not this site's.

**Aurora is the Play build without the Google account.** That is what earns it a line:
same package, no install recorded against anybody. Calling it a separate source would
tell somebody they were getting a different build. There is no mirror link on this page
and there will not be one, since a reader who uses Aurora already has Aurora.

**The signing fingerprints are spelled out under the channels.** A copy of the app can
reuse the name and the icon; it cannot reuse the certificate. The strings are
`signatures` in `messages/*.json`. There are two
because Play re-signs with Google's key (`8fa369eb...`), while GitHub, Obtainium and the
reproducible F-Droid build carry the developer key (`093e1e29...`). Both values come
from the Journal's pre-release-human ticket 14 and its release artifacts. If either key
ever changes, these strings change in the same commit as the Journal's `SECURITY.md`.

### Staged: the Play signing warning

*Gate: Play going live. The Journal README (Android channels) settles the question this block
used to wait on: the planned F-Droid route verifies a reproducible build and keeps the
developer signature that GitHub and Obtainium use, while Play keeps its own app-signing key.
So the warning belongs next to Play, not F-Droid. Switching between GitHub and F-Droid stays
unpublished until the channel verification in the Journal's deploy notes has been done.*

> Play signs its build with its own key, and Android will not install it over the GitHub or
> F-Droid build, or the other way round. To move between Play and the others, export an
> Archive first and check that it opens on a spare install, then uninstall, install the
> other build and import the Archive. Uninstalling removes the journal on that phone.

---

## Questions

*Gate: shipped. Search and AI discovery ticket 02 (2026-11-18). Each answer is the
first thing a search result or an assistant quotes, so it opens with the answer and
stays under 40 words. The spec section behind each claim is in the ticket's
`faq-copy.md`. Daylio and the Polish roadmap are left out because "Also in there"
already says them.*

> **Is engender free?**
> Yes. engender is free software under the GPLv3 licence. It costs nothing and has no subscription and no ads.

> **Where is my journal stored, and can anyone read it?**
> On your device, encrypted. engender has no account and no server that holds your entries, so I cannot read them.

> **Does engender work on iPhone?**
> Yes, in the browser. There is no iPhone app and none is planned, but the web version is essentially the same app, with almost the same features. Apple users can open it in Safari or put it on the Home Screen as a PWA: tap Share, then Add to Home Screen.

> **What happens if I lose my phone or forget my PIN?**
> I cannot recover either. A journal on a lost phone is gone unless you exported a backup, an encrypted file you keep somewhere else. A forgotten PIN needs the recovery key, if you made one beforehand.

> **Does engender need an internet connection?**
> No. The Android app does not even ask for internet permission. The web app loads from the server on your first visit. After that it opens offline, installed or not.

> **Does engender give medical advice?**
> No. engender never suggests a dose and shows no reference ranges. Lab results go on a chart, and the app does not interpret them.

---

## Source, licence and support

### Who made this

*Gate: shipped. Ticket 10 retitled the section and put the person first.*

> I'm Alicja Barankiewicz, a data engineer in Warsaw. I also run nazwozbior.pl, which
> searches every name in the Polish PESEL registry for anyone looking for the one that
> fits.

### Source

*Gate: shipped. The Journal repository is public, so "go and look" is checkable in
the most literal way this page has.*

> Even if I drop the project, your data stays within reach. It lives on your device, and the Android app needs no server, so it keeps working. At any time you can export your journal to CSV, which any spreadsheet opens, or to JSON; an encrypted backup also carries your photos and recordings. The code and the backup format are open, so anyone can host their own copy of the app or write a tool that reads your backup. The GPLv3 licence cannot be taken back.

No Ko-fi line. Settings has a Ko-fi row, but its link is not live yet, so a
sentence pointing at it would be false. It can come back once the link works.

### Support

*Gate: shipped. The paragraph telling the reader not to send their journal was cut
by Alicja on 2026-09-29 (ticket 10), along with the same warning in the Guide and
the Play listing.*


### Privacy policy and security contact

*The policy exists in the Journal repository (`docs/privacy-policy.en.md`). Presenting
it is a page this site does not have yet, which is structural work for ticket 03, not
a copy block for this file. Deliberately outside a blockquote, so no placeholder can
ship.*

---

## Notes for later tickets

Ticket 03 designs against this file and decides the shape of the definition entry and
the care-surfaces group. It invents no product claims.

Ticket 04 owns the acquisition mechanics: which channels render as links, read from
the Journal repository's release state, and what a live channel's entry looks like.

Ticket 06 recaptures the eight tour screenshots from invented data, against the new
design.

The Polish pass is Alicja's own, after this English lands. The grammatical-gender
section of the marketing context applies throughout, and several sentences here
address the reader in a way Polish cannot copy without picking a gender for them.

## Search and share

The description is shared by search, Open Graph and Twitter metadata. Since
2026-11-11 it is the opening of the store's full description, cut at the last
whole sentence inside 160 characters (Alicja's choice).

How masculine or feminine are you feeling today? Any dysphoria? Mark those and anything you want on your own scales.
