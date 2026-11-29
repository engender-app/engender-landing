# Landing copy, Polish

Source copy for the Polish site. Written from the claims settled in
`content/en/landing.md`, not from its sentences. Where Polish says a thing differently,
it says it differently.

**Commentary is in English, copy is in Polish.** Everything inside a blockquote is the
copy and it is Polish. Everything outside one is commentary for whoever works on this
next, and it matches the English files so the two can be read side by side. Tickets 07
and 08 can take the blockquotes alone and lose nothing they need.

**Gate markers.** `Gate: shipped` marks approved copy from the product spec.
Staged copy waits for a decision, not implementation evidence.

**The reader is never assigned a gender.** Polish inflects the second person in the past
tense and in adjectives, so an ordinary sentence addressed to the reader picks a gender
for them. Every sentence below stays in the present tense, the imperative, or an
impersonal construction. No slash forms. This is the constraint the English never has to
solve, and it is why several sentences here are built differently rather than closely.

**The author is never assigned a gender either, and this is the harder half.** The site
speaks in the first person singular, and Polish genders the first person in exactly the
same places it genders the second: „napisałem" and „napisałam" are a choice, and so is
every adjective about the speaker. The English "I" carries none of that. So the Polish
first person stays in the present and the future, where it is neutral: „nie poproszę",
„nie ja", „ode mnie", „mi". If a sentence needs the author in the past tense, the
sentence is the problem, the same rule the second person already follows. No slash forms
here either.

This is not the same constraint as the reader's, and solving one does not solve the
other. A sentence can keep the reader ungendered and still out the author in its second
clause.

**Terminology.** The app already ships in Polish, so the site follows it: wpis, nastrój,
tagi, skale, zestaw, kamienie milowe, podsumowanie, wyniki badań, blokada aplikacji,
kamuflaż, szybkie wyjście, tranzycja. Terms the shipped app has no Polish word for were
decided here and recorded in `.agents/product-marketing.md`.

---

## Product overview

### Hero

*Gate: shipped.*

**Headline**

> Czas lepiej zrozumieć swój gender.

Alicja's own line, 2026-11-24, not to be reworded. It replaced her
2026-11-11 line „Nieważne, czy znasz swój gender. Pora go zrozumieć.”
(tester-report-02 ticket 06), whose first clause read as condescending and
whose „Pora” as a telling-off. That line read „czy znasz już swój gender” until she dropped „już” the same day. An earlier draft read „Poznaj swój gender z własnych wpisów.”; she
rejected it, and its store twin „dowiedz się o nim więcej z własnych wpisów”
as form-letter Polish. Ticket 10's line was „Twoja
tranzycja w jednym miejscu, na własnym urządzeniu.”

**Subheadline**

> engender pomaga ci zrozumieć swój gender, nadając twoim uczuciom czas i kontekst.
> Prowadź swój dziennik i trackuj swój gender za pomocą proponowanych lub zdefiniowanych przez Ciebie skal, a po jakimś czasie wejdź w
> statystyki i dowiedz się czegoś nowego o sobie!

Since 2026-11-25 it opens with „engender pomaga ci zrozumieć swój gender”
(Alicja), and the store's full description opens with the same sentence.

Since tester-report-02 ticket 06 the line is the mechanism only, as in
English, written first in Polish and not translated. Euphoria and dysphoria
are the scales it names (Alicja, 2026-11-11). „Zobaczysz” is future tense, so
it genders nobody. The breadth list, „Bez konta, bez serwera, bez opłat” and
„Od osób trans dla osób trans” left the line for the tagline and the promise
strip.

„HRT”, not „HTZ”: Alicja's call on 2026-10-07, the same word the app and the store listing use.
„Ćwiczenia głosu” follows the app's own „ćwiczenia głosu” in the microphone
permission text, and „podsumowanie do lekarza” is the app's title for the
clinician summary.

**Tagline**

> Za darmo. Bez konta. 100% lokalnie.

The cue beside the action since tester-report-02 ticket 06; it replaced
Alicja's 2026-09-29 line „Otwarty kod, za darmo na zawsze.” „100% lokalnie”
is her wording (2026-11-11), chosen over „Dziennik zostaje na twoim
urządzeniu.” It sits on the
field under the supporting line.

**Primary action**

„Zacznij dziś” since tester-report-02 ticket 06 (2026-11-11); „Otwórz dziennik”
until then. The Acquisition section below has the earlier reasoning.

### The promise strip

*Gate: shipped.*

> **Za darmo, na zawsze.** Bez opłat, bez abonamentu, bez reklam. Aplikacja jest
> dostępna na licencji GPLv3, a jej kod jest otwarty, więc nigdy nie zobaczysz w
> engender reklamy czy płatnej subskrypcji.

> **Nic na sprzedaż.** Aplikacja nie posiada serwera ani koncepcji konta. Dziennik
> jest zapisany tylko i wyłącznie na twoim urządzeniu, zaszyfrowany. Nie musisz ufać
> nikomu, że nie sprzeda Twoich najbardziej intymnych danych - ponieważ zwyczajnie nie
> mam do nich dostępu.

> **Wszystko w jednym miejscu.** Dziennik, statystyki, HRT, operacje, próby genderowe
> (zaimki, imię, prezentacja), ery (np przed coming out, po HRT), ćwiczenia głosu i
> podsumowanie do lekarza, które można wydrukować. To tylko wierzchołek góry lodowej!

> **Od osób trans dla osób trans.** Aplikacja jest napisana przez pojedynczą trans
> programistkę z Warszawy. Nie stoi za nią żadna korporacja.

„Nigdy go nie widzę” and „nie sprzedam” keep the author in the present and the
future, where Polish does not gender the first person.

### What this is

*Gate: shipped.*

> engender to miejsce na twoją tranzycję: jak się czujesz z dnia na dzień, jakie leki
> przyjmujesz, co próbujesz (np imię czy zaimki), co cię czeka (wizyty, operacje) i co
> już za tobą (kamienie milowe, ery). Rdzeniem aplikacji jest dziennik. Wokół niego jest
> kilkanaście modułów poświęconych różnym aspektom tranzycji.
>
> Nic o tobie nie decyduje. Skale nazywasz po swojemu i wybierasz, co trackować, a
> aplikacja nigdy cię nie oceni. engender wie, że każda tranzycja jest inna - dlatego w
> ustawieniach możesz samx wybrać, które funkcjonalności cię interesują, a które nie.
>
> To wolne oprogramowanie: bez ceny, subskrypcji ani reklam. Licencja GPLv3 pilnuje,
> żeby tak zostało.

„Skale nazywasz po swojemu” instead of „sam nazywasz”, which would gender the
reader.

### Where it stands on privacy

*Gate: shipped. The full page is `privacy.md` and this is only the handoff to it.*

> Dziennik zostaje tylko na twoim urządzeniu, chyba że samx go wyeksportujesz. To
> oznacza, że nikt nie sprzeda Twoich danych, ale oznacza również, że nie da się
> odzyskać dziennika, do którego dostęp stracisz.
>
> Na urządzeniu jest zaszyfrowany, a ty wybierasz, czym go otwierasz: hasłem, PIN-em,
> odciskiem palca lub twarzą albo blokadą samego urządzenia. Na Androidzie aplikacja nie
> prosi nawet o dostęp do internetu. W przeglądarce serwer WWW widzi pobieranie
> aplikacji i sprawdzanie aktualizacji, ale nie ma dostępu do dziennika.
>
> Jeśli nie chcesz polegać na moim serwerze, możesz postawić aplikację u siebie: każdy
> release publikuje ją jako bundle do wystawienia z własnego serwera.

---

## Visual tour

### No screenshot notice

The line saying every screenshot uses invented data, and the short "invented
entries" tags on the captions, were cut by Alicja on 2026-09-29 (ticket 10). The
screenshots still use invented data; the page no longer says so.

### Captions

*Gate: shipped, all eight.*

**Ekran główny**

> Powitanie, co przed tobą (dawki leków, wizyty, kamienie milowe), szybkie zaznaczenie nastroju oraz przypięte moduły aplikacji.

**Wpis**

> Nastrój, twoje skale, tagi, notatka, zdjęcia. Jedynie nastrój jest obowiązkowy, więc dzień, w którym energii starczyło tylko na nastrój, i tak się liczy.

**Miesiąc**

> Dni pokolorowane według nastroju lub innej skali, którą wybierzesz, a do tego proste przeglądanie wpisów po dacie i wyszukiwanie.

**Jeden dzień, dwa wpisy**

> Gender jest zmienny w czasie, czasem mniej lub bardziej dynamicznie, więc możesz dodać
> tyle wpisów w ciągu dnia, ile potrzebujesz. Przy wyświetlaniu dnia aplikacja uśrednia
> do jednej wartości.

**Wyszukiwanie**

> Szukaj w notatkach i tagach w trakcie pisania.

**Pół roku jednej skali**

> Każda skala ma swój wykres i swoją średnią z okresu, który wybierzesz.

**Kamienie milowe**

> Twoje ważne dni. Te przed tobą odliczają czas. Te za tobą wracają co roku jako
> przypomnienia dobrych chwil.

**Głos**

> Ten sam tekst przeczytany dziś i miesiąc temu, obok siebie. Wysokość, rezonans i tempo
> mówienia opisują każde nagranie.

**Eksport**

> Eksport pakuje dziennik do jednego pliku i szyfruje go wybranym hasłem.

---

## Feature summary

Same order and same claims as the English grid (ticket 10). Two English sentences
address the reader in the past tense, "a day where all you managed was a mood" and
"the chapter you were in when you wrote it", so the Polish is built around them:
„dzień z samym nastrojem to też dzień z wpisem” and „rozdziału, w którym powstał”.

### Features

*Gate: shipped.*

> **Dziennik** Jak minął twój dzień. Nastrój, notatka, własne skale, tagi, zdjęcia,
> notatka głosowa i miejsce na ciele, w którym pojawiła się dysforia albo euforia.
> Aby dodać wpis, wystarczy zaznaczyć nastrój.

> **Statystyki** Z dnia na dzień trudno zobaczyć, czy coś się zmienia. Patrząc na kilka
> miesięcy widać to od razu. Statystyki są właśnie po to - pozwalają spojrzeć na swój
> gender analitycznie, aby zrozumieć go lepiej. Statystyki pozwalają na
> dostrzeżenie korelacji, np zależności poziomów dysforii od różnych czynników.

> **HRT** Harmonogram przyjmowanych leków z przypomnieniem o następnej dawce i kończącym
> się zapasie, oraz wynikami badań na wykresie. Aplikacja nie podpowiada dawek i nie
> pokazuje norm laboratoryjnych.

> **Operacje** Osobny dziennik dla każdego zabiegu: konsultacje, termin,
> rekonwalescencja, i zdjęcia, które zostają w aplikacji, a nie w galerii telefonu.

> **Próbowanie** Wypróbuj imię, zaimki, styl albo ubranie. Nadaj próbie datę początku,
> zapisuj po drodze, jak się z nią czujesz, i zamknij ją, kiedy już wiesz czy ją
> odrzucić, czy przyjąć na dobre.

> **Ery** Nazwij rozdziały własnej historii. Ery są zaznaczane na osi czasu i przy
> kamieniach milowych, więc każdy zapis widać na tle ery, w której powstał.

> **Głos** Ćwicz, nagrywaj za każdym razem ten sam tekst i porównuj go z własnymi
> wcześniejszymi nagraniami. Wysokość, rezonans i tempo mówienia opisują nagranie, ale
> nie oceniają głosu.

> **Podsumowanie do lekarza** Już nic nie umknie ci na wizycie u endo. Dawki, wyniki badań, skutki uboczne i zauważone zmiany pokażesz na jednym wydruku, za wybrany okres i tylko z tymi sekcjami, które wybierzesz.

### Also in there

*Gate: shipped.*

> Poza tym: wyszukiwanie w notatkach i tagach, kamienie milowe z odliczaniem i
> rocznicami, listy do siebie, mapa kroków prawnych w Polsce z miejscem na własne,
> instytucje, w których po wyroku trzeba zmienić dane, czas noszenia bindera i tuckingu,
> sesje depilacji, kolejki do specjalistów, notatki o lekarzach, do których chodzisz,
> koszt każdej wizyty i recepty, przygotowanie do wizyty, Bezpieczna przestrzeń z
> dobrymi dniami i własną listą rzeczy, które pomagają, spis organizacji trans i
> telefonów zaufania dostępny bez internetu, jedna biblioteka zdjęć na wszystko i
> miejsce na skierowania i postanowienia sądu. Rok zapisków w Daylio da się
> zaimportować.

### Kopie i eksport

*Gate: shipped.*

> **Kopie zapasowe.** Eksport pakuje dziennik do jednego pliku i szyfruje go wybranym przez
> ciebie hasłem. Import działa w jednym z dwóch trybów - dopisanie (dopisuje
> zaimportowane wpisy do istniejącego dziennika) lub nadpisanie
>
> **Automatyczne kopie.** Na Androidzie zaszyfrowana kopia zapasowa trafia co tydzień albo co
> miesiąc do wybranego folderu. Aplikacja pokazuje, kiedy ostatnia kopia się udała, a
> kiedy nie.
>
> **Przejście z Daylio.** Import z pliku CSV lub kopii zapasowej z Daylio. Zanim
> cokolwiek zapisze, pokazuje podsumowanie.
>
> **Eksport.** CSV albo JSON. Taki plik nie jest zaszyfrowany, więc używaj na własną
> odpowiedzialność!
>
> **Przypomnienia o kopii.** Jeśli ostatnia kopia ma więcej niż 30 dni, aplikacja
> przypomina o zrobieniu kopii. Można wyłączyć w ustawieniach.

### Na telefonie

*Gate: shipped.*

> **Na Androidzie.** Działa bez sieci i nawet nie prosi o dostęp do internetu, więc nie
> ma jak nigdzie wysłać twojego dziennika.
>
> **Przypomnienia.** Jednorazowe lub powtarzalne powiadomienia na telefonie.
> Przypomnienie o leku otwiera zapis dawek tego leku, a na samym powiadomieniu
> są przyciski Przyjęto i Pomiń.
>
> **Codzienne pytanie.** Raz dziennie, o wybranej porze. Nie pojawia się w dni, w które
> jest już wpis.
>
> **Instalacja.** Dodaj aplikację do ekranu głównego i otwieraj ją stamtąd.
>
> **Działa bez sieci.** Po pierwszej wizycie otworzysz dziennik także bez internetu.

### Jeśli potrzebujesz prywatności

*Gate: shipped.*

> W sekcji Prywatność i dane wybierasz, jak otwierać dziennik. Może być stale
> odblokowany, ale może również korzystać z PINu, hasła czy odcisku palca. Możesz
> również skorzystać z opcji kamuflażu, który zmieni ekran blokady, ikonę oraz nazwę
> aplikacji w systemie na neutralną.
>
> **Dostęp.** Hasło, PIN lub biometria.
>
> **Kamuflaż.** Karta przeglądarki pokazuje „Notatki” zamiast engender. Na Androidzie
> aplikacja dostaje neutralną nazwę i ikonę, a ekran blokady, widżety i powiadomienia
> zmieniają nazwy na neutralne. Po odblokowaniu dziennika w środku aplikacja nie zmienia
> się w ogóle.
>
> **Ponowna blokada.** Dziennik może się blokować od razu po wyjściu z aplikacji, po
> minucie, pięciu minutach albo dopiero po ponownym uruchomieniu.
>
> **Metadane zdjęć.** Gdy dodasz zdjęcie do dziennika, engender zapisze kopię bez
> informacji o miejscu zrobienia zdjęcia i o urządzeniu.
>
> **Zrzuty i nagrania ekranu.** Na Androidzie włącz Blokuj zrzuty ekranu, żeby
> zablokować zrzuty i nagrania oraz ukryć podgląd dziennika na liście ostatnich aplikacji.
>
> **Szyfrowanie.** engender szyfruje bazę dziennika losowym kluczem, a do
> szyfrowania zdjęć i nagrań używa AES-256-GCM. Na Androidzie klucz dziennika
> chroni Android Keystore.

### Wygląd

*Gate: shipped.*

> **Szesnaście palet**: transpłciowa, niebinarna, genderfluid, biseksualna, lesbijska,
> panseksualna, tęczowa, agender, gejowska, genderqueer, interpłciowa, aseksualna,
> demiboy, demigirl, trigender i polska.
>
> **Dwa języki.** Polski i angielski

---

## Acquisition

*Gate: shipped for the primary action. Everything Android is gated on Journal tickets 18
and 11, exactly as in the English file.*

**The copy for this section is not in this file.** It is in `messages/pl.json`, under the
same keys as the English, and it is on the page today. The English file explains why: a
string that already ships gets one home, not two.

**The button is called „Zacznij dziś”** since tester-report-02 ticket 06. It
starts nothing new for someone coming back: today is where every visit starts.
What follows is why it was „Otwórz dziennik” before, and it still explains
why „Zacznij dziennik” is wrong. The spec fixes the English wording and fixes
nothing in Polish, and this is where that was open. „Zacznij dziennik” says start a new
one, which is wrong for anyone coming back to theirs, and „Start” as a Polish verb is not
Polish. What the link does is open the journal in the browser, so that is what it says.
The imperative also keeps the reader ungendered, which rules out most of the alternatives
before the meaning does. Lowercase „dziennik”, following the register the English file
settled: the product is engender and the thing it holds is your journal.

**Vocabulary in the channel notes.** „Wydanie” for a GitHub Release, and that is now the
only one. „Pakiet” for the Android package and „wersja deweloperska” for a debug build
both left with the sentences that needed them, when the notes were cut to one line each.
None of the three was product vocabulary, so none of them went into the table in
`.agents/product-marketing.md`. The one entry that did is the button.

**„Jeszcze niedostępne” is the status,** in the neuter, as a label rather than as
agreement with a channel name. Aurora is feminine, Google Play and Obtainium behave as
masculine, F-Droid likewise, and a status that has to agree with four different names is
a status that eventually gets one of them wrong.

**The Google Play note is a mark against Play, and is meant to be.** „Aplikację dla osób
trans” is blunter than the English original's „aplikacja”, and it is the accurate reading
of what a Play install records: not that some app arrived, but which one. Polish carries
this without a euphemism, so it does not get one.

Play is listed last in both languages, and both say so. „Nie bez powodu” is the whole
argument compressed, with the reason one line below on the Play entry itself, which is
where a reader is looking when it matters.

### Staged: the Play signing warning

*Gate: Play going live, same as the English block, published in both languages at once or
in neither.*

> Wersję z Google Play podpisuje Google własnym kluczem, więc Android nie zainstaluje jej
> na miejscu wersji z GitHuba albo F-Droida ani odwrotnie. Przejście między Play a resztą
> wygląda tak: najpierw zrób archiwum i sprawdź, czy otwiera się na zapasowej instalacji,
> potem odinstaluj aplikację, zainstaluj drugą wersję i wczytaj archiwum z powrotem.
> Odinstalowanie usuwa dziennik z tego telefonu.

---

## Pytania

*Gate: shipped. Ticket 02 wyszukiwania i AI (2026-11-18), napisane po polsku, nie
tłumaczone. Źródła twierdzeń są w `faq-copy.md` tego ticketu.*

> **Czy engender jest za darmo?**
> Tak. engender to wolne oprogramowanie na licencji GPLv3. Nic nie kosztuje, nie ma abonamentu ani reklam.

> **Gdzie jest zapisany mój dziennik i kto może go przeczytać?**
> Na twoim urządzeniu, zaszyfrowany. engender nie ma kont ani serwera, na którym leżałyby wpisy, więc nie mogę ich przeczytać.

> **Czy engender działa na iPhonie?**
> Tak, przez przeglądarkę. Aplikacji na iPhone'a nie ma i nie jest planowana, ale wersja webowa to w zasadzie ta sama aplikacja, z prawie tymi samymi funkcjami. Na sprzęcie Apple można ją otworzyć w Safari albo zainstalować jako PWA: Udostępnij, potem „Do ekranu początkowego”.

> **Co, jeśli zgubię telefon albo zapomnę PIN-u?**
> Nie odzyskam ani dziennika, ani PIN-u. Dziennik ze zgubionego telefonu przepada, chyba że masz kopię zapasową: zaszyfrowany plik wyeksportowany wcześniej i trzymany gdzie indziej. Na zapomniany PIN pomaga klucz odzyskiwania, ale trzeba go utworzyć zawczasu.

> **Czy engender potrzebuje internetu?**
> Nie. Aplikacja na Androida nawet nie prosi o dostęp do internetu. Wersja w przeglądarce pobiera się z serwera przy pierwszej wizycie, a potem otwiera się bez sieci, także bez instalacji.

> **Czy engender udziela porad medycznych?**
> Nie. engender nie podpowiada dawek i nie pokazuje norm laboratoryjnych. Wyniki badań rysuje na wykresie i ich nie interpretuje.

---

## Source, licence and support

### Who made this

*Gate: shipped. Ticket 10 retitled the section „Kto to robi”, present tense, so
the heading does not gender the author.*

> Nazywam się Alicja Barankiewicz i na co dzień zajmuję się inżynierią danych w
> Warszawie. Prowadzę też nazwozbior.pl, wyszukiwarkę wszystkich imion z rejestru PESEL
> dla osób, które szukają imienia dla siebie.

### Source

*Gate: shipped. The Journal repository is public now, which was the condition this
block waited on.*

> Nawet jeśli porzucę ten projekt, łatwo dostaniesz się do swoich danych. Są na twoim urządzeniu, a aplikacja na Androida nie potrzebuje żadnego serwera, więc będzie działać dalej. W każdej chwili możesz wyeksportować dziennik do CSV, które otworzy każdy arkusz kalkulacyjny, albo do JSON; zaszyfrowana kopia zapasowa obejmuje też zdjęcia i nagrania. Kod i format kopii są otwarte, więc każdy może postawić własną wersję aplikacji albo napisać narzędzie, które odczyta twoją kopię. Licencji GPLv3 nie da się cofnąć.

### Support

*Gate: shipped. The paragraph telling the reader not to send their journal was cut
by Alicja on 2026-09-29 (ticket 10), along with the same warning in the Guide and
the Play listing.*


The English asks for what happened and what the reader expected instead. Both are
past-tense addresses to the reader in English, which in Polish would pick a gender, so
the Polish asks for the same two things in the present tense.

### Privacy policy and security contact

*Gate: Journal ticket 21, which writes the policy and fixes the security contact. This
site presents them and may not run ahead of them. No copy here yet.*

The placeholder is outside a blockquote here, which is the only place it may sit, since
tickets 07 and 08 take the blockquotes as copy. The English file used to keep its
placeholder inside one; that is fixed.

---

## Notes for later tickets

Ticket 07 owns titles, descriptions and structured data. The Polish page needs its own,
written as Polish, not as a translated title tag. The only claims available to mark up
are the ones marked shipped here.

Ticket 09 is where Polish length stops being a copy question and becomes a layout one.
Polish runs longer than English almost everywhere in this file, and the feature labels
run longest.

Numbers and dates in Polish copy: a space as the thousands separator, a comma for
decimals, `24.02.2026` or `24 lutego 2026` for dates, `14:30` for times, months and
languages in lower case. Nothing in this file needs a formatted date yet, but ticket 09
and the Play listing will.

## Search and share

The description is shared by search, Open Graph and Twitter metadata. Since
2026-11-11 it is the opening of the store's full description, cut at the last
whole sentence inside 160 characters (Alicja's choice). „Samx” stands where
her text had „sam”, which would gender the reader; it is hers to confirm.

Czujesz się dziś męsko czy kobieco? Jest dziś bardziej dysforycznie czy euforycznie? Trackuj to oraz cokolwiek zechcesz za pomocą skal, które definiujesz samx.
