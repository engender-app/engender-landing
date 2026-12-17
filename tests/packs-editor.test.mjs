/* The packs page's logic, without a browser: what a draft sends, the link
   that opens the issue form, and the problems a draft shows before it can
   be sent. Every submission is checked with the copied Journal schema's own
   packFromSubmission, which is what the issue Action and pack:import run. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { packFromSubmission, renderPackFiles } from '../src/lib/packs/packSchema.ts';
import {
  ISSUE_FIELD,
  ISSUE_TEMPLATE,
  MAX_ISSUE_URL,
  draftFromPack,
  draftProblems,
  editCount,
  issueUrl,
  mailtoUrl,
  newDraft,
  originalOf,
  packFileName,
  stepState,
  submissionFrom,
  submissionText,
} from '../src/lib/packs/editor.ts';

const read = (file) => JSON.parse(readFileSync(new URL(`../src/lib/packs/data/pl/${file}`, import.meta.url), 'utf8'));
const pl = { pack: read('pack.json'), texts: { pl: read('pl.json'), en: read('en.json') } };
const today = '2026-12-17';

/** What the Action would make of a draft: the pack, or its problems. */
const accepted = (draft, base) => packFromSubmission(JSON.parse(submissionText(submissionFrom(draft, base))), base, today);

function filledDraft() {
  const draft = newDraft('de', 'de', 'Deutschland');
  draft.caveat = 'Das Selbstbestimmungsgesetz gilt seit dem 1. November 2024.';
  draft.markerNote = 'Der Eintrag kann weiblich, männlich, divers oder leer sein.';
  draft.sources = 'Gesetzestext, Stand 1. Dezember 2026.';
  draft.steps[0].title = 'Anmeldung beim Standesamt';
  draft.steps[0].notes = 'Drei Monate vor der Erklärung.\n\nDie Anmeldung kostet nichts.';
  draft.steps.push({ id: 'second', key: null, title: 'Erklärung abgeben', notes: '' });
  return draft;
}

test('the issue form fills the one field the link names', () => {
  const form = readFileSync(new URL('../src/lib/packs/roadmap-pack.yml', import.meta.url), 'utf8');
  const ids = [...form.matchAll(/^\s+id:\s*(\S+)/gm)].map((match) => match[1]);
  assert.deepEqual(ids, [ISSUE_FIELD]);
  assert.equal(ISSUE_TEMPLATE, 'roadmap-pack.yml');
});

test('a short pack rides in the link, in the form field, with its title', () => {
  const text = submissionText(submissionFrom(filledDraft()));
  const { url, prefilled } = issueUrl(text, 'de', 'Deutschland');
  assert.equal(prefilled, true);
  const parsed = new URL(url);
  assert.equal(`${parsed.origin}${parsed.pathname}`, 'https://github.com/engender-app/engender/issues/new');
  assert.equal(parsed.searchParams.get('template'), ISSUE_TEMPLATE);
  assert.equal(parsed.searchParams.get(ISSUE_FIELD), text);
  assert.equal(parsed.searchParams.get('title'), 'Pack de: Deutschland');
  assert.ok(url.length <= MAX_ISSUE_URL);
});

test('past the link limit the form opens empty, so the page copies the text instead', () => {
  const text = submissionText(submissionFrom(draftFromPack(pl), pl));
  const { url, prefilled } = issueUrl(text, 'pl', 'Polska');
  assert.equal(prefilled, false);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('template'), ISSUE_TEMPLATE);
  assert.equal(parsed.searchParams.get('title'), 'Pack pl: Polska');
  assert.equal(parsed.searchParams.has(ISSUE_FIELD), false);
  assert.ok(`${url}&${ISSUE_FIELD}=${encodeURIComponent(text)}`.length > MAX_ISSUE_URL);
});

test('the email names the file and goes to the support address', () => {
  const url = new URL(mailtoUrl('Pack pl', 'Attached: pack-pl.json'));
  assert.equal(url.protocol, 'mailto:');
  assert.equal(url.pathname, 'help@engender.app');
  assert.equal(url.searchParams.get('subject'), 'Pack pl');
  assert.equal(url.searchParams.get('body'), 'Attached: pack-pl.json');
  assert.equal(packFileName('pl'), 'pack-pl.json');
});

test('a new pack passes the schema, with keys from its titles and two notes from a blank line', () => {
  const result = accepted(filledDraft());
  assert.ok('pack' in result, JSON.stringify(result));
  const { pack, texts } = result.pack;
  assert.deepEqual(pack.steps, [{ key: 'de-legal-anmeldung-beim-standesamt', note: true, secondNote: true }, { key: 'de-legal-erklarung-abgeben' }]);
  assert.equal(pack.origin, 'contributors');
  assert.equal(pack.reviewers, 0);
  assert.equal(texts.de['de-legal-anmeldung-beim-standesamt.note'], 'Drei Monate vor der Erklärung.');
  assert.equal(texts.de['de-legal-anmeldung-beim-standesamt.secondNote'], 'Die Anmeldung kostet nichts.');
});

test('two steps with one title get two keys', () => {
  const draft = filledDraft();
  draft.steps[1].title = draft.steps[0].title;
  const result = accepted(draft);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.deepEqual(result.pack.pack.steps.map((step) => step.key), ['de-legal-anmeldung-beim-standesamt', 'de-legal-anmeldung-beim-standesamt-2']);
});

test('Cyrillic titles are transliterated, and Polish letters fold', () => {
  const draft = newDraft('ua', 'uk', 'Україна');
  Object.assign(draft, { caveat: 'Застереження.', markerNote: 'Позначка.', sources: 'Джерела.' });
  draft.steps[0].title = 'Довідка з лікарні';
  const result = accepted(draft);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.equal(result.pack.pack.steps[0].key, 'ua-legal-dovidka-z-likarni');
  const polish = filledDraft();
  polish.steps[0].title = 'Złożenie wniosku w sądzie łódzkim';
  assert.equal(submissionFrom(polish).pack.steps[0].key, 'de-legal-zlozenie-wniosku-w-sadzie');
});

test('a title with no letters to spell a key from keeps one key wherever its row moves', () => {
  const draft = newDraft('ge', 'ka', 'საქართველო');
  Object.assign(draft, { caveat: 'ა.', markerNote: 'ბ.', sources: 'გ.' });
  draft.steps[0].title = 'საბუთი';
  draft.steps.unshift({ id: 'first', key: null, title: 'განცხადება', notes: '' });
  const before = submissionFrom(draft).pack.steps.map((step) => step.key);
  draft.steps.reverse();
  const after = submissionFrom(draft).pack.steps.map((step) => step.key);
  assert.deepEqual(after, [...before].reverse());
  assert.ok(accepted(draft) && 'pack' in accepted(draft));
});

test('an existing pack sent back unchanged comes out byte for byte the same', () => {
  const result = accepted(draftFromPack(pl), pl);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.deepEqual(renderPackFiles(result.pack), renderPackFiles(pl));
});

test('reordering keeps every key and every translation', () => {
  const draft = draftFromPack(pl);
  draft.steps.reverse();
  const result = accepted(draft, pl);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.deepEqual(result.pack.pack.steps.map((step) => step.key), [...pl.pack.steps].reverse().map((step) => step.key));
  assert.deepEqual(result.pack.texts.en, pl.texts.en);
  assert.deepEqual(result.pack.pack.renamed, {});
});

test('an edited step gets a new key, carries its ticks and drops its old translation', () => {
  const draft = draftFromPack(pl);
  const fee = draft.steps.find((step) => step.key === 'pl-legal-court-fee');
  fee.title = 'Opłata 200 zł na konto sądu';
  assert.equal(stepState(fee, pl), 'changed');
  assert.equal(stepState(draft.steps[0], pl), 'kept');
  const result = accepted(draft, pl);
  assert.ok('pack' in result, JSON.stringify(result));
  const { pack, texts } = result.pack;
  assert.ok(pack.steps.some((step) => step.key === 'pl-legal-court-fee-2' && step.note === true));
  assert.deepEqual(pack.renamed, { 'pl-legal-court-fee': 'pl-legal-court-fee-2' });
  assert.equal(texts.pl['pl-legal-court-fee-2.title'], 'Opłata 200 zł na konto sądu');
  assert.equal(texts.en['pl-legal-court-fee.title'], undefined);
  assert.equal(texts.en['pl-legal-court-fee-2.title'], undefined);
  assert.equal(texts.en['pl-legal-which-court.title'], pl.texts.en['pl-legal-which-court.title']);
});

test('a step added to an existing pack is new', () => {
  const draft = draftFromPack(pl);
  draft.steps.push({ id: 'added', key: null, title: 'Nowy krok', notes: '' });
  assert.equal(stepState(draft.steps.at(-1), pl), 'new');
  assert.equal(stepState(draft.steps.at(-1), undefined), 'kept');
});

test('a removed step is retired, so the key check knows it went on purpose', () => {
  const draft = draftFromPack(pl);
  draft.steps = draft.steps.filter((step) => step.key !== 'pl-legal-expert');
  const result = accepted(draft, pl);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.deepEqual(result.pack.pack.retired, ['pl-legal-expert']);
  assert.equal(result.pack.texts.en['pl-legal-expert.title'], undefined);
});

test('an edited caveat drops only its own translation, so a new figure is not a problem', () => {
  const draft = draftFromPack(pl);
  draft.caveat = pl.texts.pl.caveat.replace('2025', '2027');
  const result = accepted(draft, pl);
  assert.ok('pack' in result, JSON.stringify(result));
  assert.equal(result.pack.texts.en.caveat, undefined);
  assert.equal(result.pack.texts.en.markerNote, pl.texts.en.markerNote);
});

test('the institutions an existing pack has travel with it untouched', () => {
  const sent = submissionFrom(draftFromPack(pl), pl);
  assert.deepEqual(sent.pack.institutions, pl.pack.institutions);
  for (const key of pl.pack.institutions) assert.equal(sent.texts.pl[`${key}.name`], pl.texts.pl[`${key}.name`]);
});

test('a draft names its own missing and broken fields before the schema is asked', () => {
  const draft = newDraft('de', 'de', '');
  draft.steps[0].notes = 'Eins.\n\nZwei.\n\nDrei.';
  const problems = draftProblems(draft, undefined, today);
  assert.deepEqual(problems.fields, {
    name: 'missing',
    caveat: 'missing',
    markerNote: 'missing',
    sources: 'missing',
    [`${draft.steps[0].id}.title`]: 'missing',
    [`${draft.steps[0].id}.notes`]: 'tooManyNotes',
  });
  assert.deepEqual(problems.schema, []);
});

test('a draft with no steps says so', () => {
  const draft = filledDraft();
  draft.steps = [];
  assert.deepEqual(draftProblems(draft, undefined, today).fields, { steps: 'missing' });
});

test('a whole draft has no problems, and the schema is the last word', () => {
  assert.deepEqual(draftProblems(filledDraft(), undefined, today), { fields: {}, schema: [] });
  const draft = filledDraft();
  draft.caveat = 'x'.repeat(4001);
  assert.deepEqual(draftProblems(draft, undefined, today).schema, ['de.json: caveat is longer than 4000 characters']);
});

test('a changed step can go back to the words it came with', () => {
  const draft = draftFromPack(pl);
  const step = draft.steps[3];
  const original = originalOf(step, pl);
  step.title = 'Inne słowa';
  step.notes = '';
  assert.equal(stepState(step, pl), 'changed');
  Object.assign(step, originalOf(step, pl));
  assert.equal(stepState(step, pl), 'kept');
  assert.deepEqual(original, { title: pl.texts.pl[`${step.key}.title`], notes: pl.texts.pl[`${step.key}.note`] });
  assert.equal(originalOf({ id: 'x', key: null, title: '', notes: '' }, pl), null);
});

test('the edit count counts each changed text, step, removal and one reorder', () => {
  const start = draftFromPack(pl);
  const draft = draftFromPack(pl);
  draft.steps.forEach((step, i) => Object.assign(step, { id: start.steps[i].id }));
  assert.equal(editCount(draft, start), 0);
  draft.caveat += ' Zmiana.';
  draft.steps[0].title = 'Inny tytuł';
  draft.steps.splice(5, 1);
  draft.steps.push({ id: 'added', key: null, title: 'Nowy', notes: '' });
  assert.equal(editCount(draft, start), 4);
  [draft.steps[1], draft.steps[2]] = [draft.steps[2], draft.steps[1]];
  assert.equal(editCount(draft, start), 5);
});
