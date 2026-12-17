/* What the packs page edits and what it sends. A draft is the pack as a
   contributor sees it: a country, a language, four texts and an ordered
   list of steps, each a title and its notes. The page never shows a key;
   this module gives every step one when the draft is sent, by the rules the
   Journal's TRANSLATING.md sets for packs:

   - a step left as it was keeps its key;
   - a step whose text changed gets a new key (`pl-legal-court-fee` becomes
     `pl-legal-court-fee-2`) and an entry in `renamed`, so ticks carry over
     and every translation of the old wording drops out;
   - a step taken out is listed under `retired`;
   - a new step's key comes from its title.

   The submission is the `{ pack, texts }` file packSchema.ts's
   packFromSubmission reads, which is what both the issue Action and
   `npm run pack:import` run. */
import { SOURCE_URL } from '../site.ts';
import { packFromSubmission, type BundledPack, type PackStep, type PackTexts } from './packSchema.ts';

export interface DraftStep {
  /** The page's own handle for the row, stable across edits and moves. */
  readonly id: string;
  /** The key the step had in the pack it came from, or null for a new step. */
  readonly key: string | null;
  title: string;
  /** One note, or two separated by a blank line. */
  notes: string;
}

export interface Draft {
  cc: string;
  source: string;
  name: string;
  caveat: string;
  markerNote: string;
  sources: string;
  steps: DraftStep[];
}

export interface Submission {
  pack: {
    key: string;
    source: string;
    steps: PackStep[];
    institutions: readonly string[];
    renamed: Record<string, string>;
    retired: string[];
  };
  texts: Record<string, Record<string, string>>;
}

/** The issue form the GitHub route opens, and its one field. The form is
    copied in by scripts/sync-packs.mjs and a test reads the id from it. */
export const ISSUE_TEMPLATE = 'roadmap-pack.yml';
export const ISSUE_FIELD = 'pack';

/** The longest issue link the page hands GitHub. GitHub answers a request
    line much past 8 KB with 414, so a pack that would make the link longer
    rides in the clipboard instead. */
export const MAX_ISSUE_URL = 8000;

/** The Journal's support address, as its src/lib/support/problemReport.ts
    names it. */
export const SUPPORT_ADDRESS = 'help@engender.app';

const FIXED = ['name', 'caveat', 'markerNote', 'sources'] as const;

let lastId = 0;
export const stepId = () => `step-${++lastId}`;

/** A note field as the one or two notes it holds. */
export const notesOf = (notes: string): string[] =>
  notes
    .split(/\n\s*\n/)
    .map((note) => note.trim())
    .filter(Boolean);

export function newDraft(cc: string, source: string, name: string): Draft {
  return { cc, source, name, caveat: '', markerNote: '', sources: '', steps: [{ id: stepId(), key: null, title: '', notes: '' }] };
}

export function draftFromPack({ pack, texts }: BundledPack): Draft {
  const text = texts[pack.source];
  return {
    cc: pack.key,
    source: pack.source,
    name: text.name,
    caveat: text.caveat,
    markerNote: text.markerNote,
    sources: text.sources,
    steps: pack.steps.map((step) => ({ id: stepId(), key: step.key, title: text[`${step.key}.title`] ?? '', notes: originalNotes(text, step.key) })),
  };
}

function originalNotes(text: PackTexts, key: string): string {
  return [text[`${key}.note`], text[`${key}.secondNote`]].filter(Boolean).join('\n\n');
}

/** Whether a row is a step of the pack being updated left as it was, one
    whose wording changed, or one the contributor added. A draft with no pack
    behind it has nothing to compare with, so every row is simply kept. */
export function stepState(step: DraftStep, base: BundledPack | undefined): 'kept' | 'changed' | 'new' {
  if (!base) return 'kept';
  if (step.key === null || !base.pack.steps.some(({ key }) => key === step.key)) return 'new';
  const text = base.texts[base.pack.source];
  const same =
    step.title.trim() === (text[`${step.key}.title`] ?? '').trim() &&
    JSON.stringify(notesOf(step.notes)) === JSON.stringify(notesOf(originalNotes(text, step.key)));
  return same ? 'kept' : 'changed';
}

/* Cyrillic and Greek letters as Latin ones, so a Ukrainian or Greek title
   still reads in its key. Scientific transliteration, simplified to ASCII. */
const SPELLED: Record<string, string> = Object.fromEntries(
  [
    'а a', 'б b', 'в v', 'г h', 'ґ g', 'д d', 'е e', 'є ie', 'ж zh', 'з z', 'и y', 'і i', 'ї i', 'й i', 'к k', 'л l', 'м m', 'н n', 'о o',
    'п p', 'р r', 'с s', 'т t', 'у u', 'ф f', 'х kh', 'ц ts', 'ч ch', 'ш sh', 'щ shch', 'ь ', 'ю iu', 'я ia', 'ё e', 'ы y', 'э e', 'ъ ',
    'ђ dj', 'ј j', 'љ lj', 'њ nj', 'ћ c', 'џ dz', 'ѓ g', 'ќ k', 'ѕ dz',
    'α a', 'β v', 'γ g', 'δ d', 'ε e', 'ζ z', 'η i', 'θ th', 'ι i', 'κ k', 'λ l', 'μ m', 'ν n', 'ξ x', 'ο o', 'π p', 'ρ r', 'σ s', 'ς s',
    'τ t', 'υ y', 'φ f', 'χ ch', 'ψ ps', 'ω o',
  ].map((pair) => [pair[0], pair.slice(2)]),
);

/** A title as a key's tail: Latin, Cyrillic and Greek letters spelled in
    plain Latin, the first four words. A title in another script spells
    nothing, and gets null. */
function slug(title: string): string | null {
  const folded = [...title.toLowerCase().normalize('NFC')]
    .map((char) => SPELLED[char.normalize('NFD').replace(/\p{M}/gu, '')] ?? char)
    .join('')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/æ/g, 'ae')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
  const words = folded.split(/[^a-z0-9]+/).filter(Boolean).slice(0, 4);
  return words.length > 0 ? words.join('-') : null;
}

/** The next free key after `key`: its trailing number counted up, or -2. */
function bumped(key: string, used: Set<string>): string {
  const match = key.match(/^(.*)-(\d+)$/);
  let [stem, n] = match ? [match[1], Number(match[2]) + 1] : [key, 2];
  while (used.has(`${stem}-${n}`)) n++;
  return `${stem}-${n}`;
}

const free = (key: string, used: Set<string>) => (used.has(key) ? bumped(key, used) : key);

/** Every row's key, in order, and the renames the new keys need. A kept
    step keeps its key; a changed one is bumped and renamed; a new one is
    spelled from its title, or from its row when the title spells nothing,
    so the key stays with the row when it moves. */
function assignKeys(draft: Draft, base: BundledPack | undefined): { keys: string[]; renamed: Record<string, string> } {
  const used = new Set<string>(
    base ? [...base.pack.steps.map(({ key }) => key), ...base.pack.institutions, ...Object.keys(base.pack.renamed), ...Object.values(base.pack.renamed), ...base.pack.retired] : [],
  );
  const states = draft.steps.map((step) => stepState(step, base));
  const keys = draft.steps.map((step, index) => (states[index] === 'kept' && step.key ? step.key : ''));
  const renamed: Record<string, string> = {};
  draft.steps.forEach((step, index) => {
    if (keys[index]) return;
    let key: string;
    if (states[index] === 'changed' && step.key) {
      key = bumped(step.key, used);
      renamed[step.key] = key;
      for (const [from, to] of Object.entries(base?.pack.renamed ?? {})) if (to === step.key) renamed[from] = key;
    } else {
      key = free(`${draft.cc}-legal-${slug(step.title) ?? step.id}`, used);
    }
    used.add(key);
    keys[index] = key;
  });
  return { keys, renamed };
}

/** The source language's text file, and the steps' structure: titles,
    one or two notes each, and the institutions' texts carried over. */
function sourceTextFor(draft: Draft, base: BundledPack | undefined, keys: string[]): { steps: PackStep[]; text: Record<string, string> } {
  const baseText: PackTexts = base?.texts[base.pack.source] ?? {};
  const text: Record<string, string> = {};
  for (const field of FIXED) text[field] = draft[field].trim();
  const steps: PackStep[] = draft.steps.map((step, index) => {
    const key = keys[index];
    const [note, secondNote] = notesOf(step.notes);
    text[`${key}.title`] = step.title.trim();
    if (note) text[`${key}.note`] = note;
    if (secondNote) text[`${key}.secondNote`] = secondNote;
    return { key, ...(note && { note: true }), ...(secondNote && { secondNote: true }) };
  });
  for (const key of base?.pack.institutions ?? []) {
    for (const part of ['name', 'note']) {
      const id = `${key}.${part}`;
      if (baseText[id] !== undefined) text[id] = baseText[id];
    }
  }
  return { steps, text };
}

/** The translations the file has to carry. A changed caveat, marker note,
    sources or name keeps its key, so the translation of the old wording is
    left out by hand: the file carries that language without it. Languages
    with nothing changed stay out of the file, and packFromSubmission keeps
    them as they are. */
function prunedTranslations(base: BundledPack | undefined, source: string, text: Record<string, string>): Record<string, Record<string, string>> {
  if (!base) return {};
  const baseText = base.texts[base.pack.source];
  const changed: string[] = FIXED.filter((field) => text[field] !== (baseText[field] ?? '').trim());
  const out: Record<string, Record<string, string>> = {};
  for (const [language, translation] of Object.entries(base.texts)) {
    if (language === source || !changed.some((field) => field in translation)) continue;
    out[language] = Object.fromEntries(Object.entries(translation).filter(([id]) => id in text && !changed.includes(id)));
  }
  return out;
}

/** The file a draft sends. `base` is the pack being updated, if any. */
export function submissionFrom(draft: Draft, base?: BundledPack): Submission {
  const { keys, renamed } = assignKeys(draft, base);
  const { steps, text } = sourceTextFor(draft, base, keys);
  const kept = new Set(keys);
  const retired = (base?.pack.steps ?? []).map(({ key }) => key).filter((key) => !kept.has(key) && !(key in renamed));
  return {
    pack: { key: draft.cc, source: draft.source, steps, institutions: base?.pack.institutions ?? [], renamed, retired },
    texts: { [draft.source]: text, ...prunedTranslations(base, draft.source, text) },
  };
}

/** The words a step of the pack being updated came with, to put back; null
    for a step the contributor added. */
export function originalOf(step: DraftStep, base: BundledPack | undefined): { title: string; notes: string } | null {
  if (!base || step.key === null || !base.pack.steps.some(({ key }) => key === step.key)) return null;
  const text = base.texts[base.pack.source];
  return { title: text[`${step.key}.title`] ?? '', notes: originalNotes(text, step.key) };
}

/** How many edits a draft holds since `start`, the draft as it opened: each
    text that differs, each step changed, added or removed, and one more
    when the remaining steps are in a different order. */
export function editCount(draft: Draft, start: Draft): number {
  let count = FIXED.filter((field) => draft[field].trim() !== start[field].trim()).length;
  if (draft.source !== start.source) count++;
  const was = new Map(start.steps.map((step) => [step.id, step]));
  const now = new Set(draft.steps.map((step) => step.id));
  for (const step of draft.steps) {
    const old = was.get(step.id);
    if (!old || old.title.trim() !== step.title.trim() || JSON.stringify(notesOf(old.notes)) !== JSON.stringify(notesOf(step.notes))) count++;
  }
  count += start.steps.filter((step) => !now.has(step.id)).length;
  const order = (steps: DraftStep[]) => steps.filter((step) => was.has(step.id) && now.has(step.id)).map((step) => step.id).join(' ');
  if (order(draft.steps) !== order(start.steps)) count++;
  return count;
}

/** The file both routes send: the submission as JSON, two-space indented. */
export const submissionText = (submission: Submission) => `${JSON.stringify(submission, null, 2)}\n`;

export const packFileName = (cc: string) => `pack-${cc}.json`;

/** The link that opens the issue form, filled in when the text fits. */
export function issueUrl(text: string, cc: string, name: string): { url: string; prefilled: boolean } {
  const base = `${SOURCE_URL}/issues/new?template=${ISSUE_TEMPLATE}&title=${encodeURIComponent(`Pack ${cc}: ${name}`)}`;
  const full = `${base}&${ISSUE_FIELD}=${encodeURIComponent(text)}`;
  return full.length <= MAX_ISSUE_URL ? { url: full, prefilled: true } : { url: base, prefilled: false };
}

export const mailtoUrl = (subject: string, body: string) =>
  `mailto:${SUPPORT_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export type FieldProblem = 'missing' | 'tooManyNotes';

/** What stops a draft from being sent. `fields` names the page's own fields
    (`name`, `caveat`, `markerNote`, `sources`, `steps`, `<row id>.title`,
    `<row id>.notes`) so each problem can sit under its field; `schema` is
    whatever the Journal's schema still finds once those are clear, word for
    word. */
export function draftProblems(draft: Draft, base: BundledPack | undefined, today: string): { fields: Record<string, FieldProblem>; schema: string[] } {
  const fields: Record<string, FieldProblem> = {};
  for (const field of FIXED) if (!draft[field].trim()) fields[field] = 'missing';
  if (draft.steps.length === 0) fields.steps = 'missing';
  for (const step of draft.steps) {
    if (!step.title.trim()) fields[`${step.id}.title`] = 'missing';
    if (notesOf(step.notes).length > 2) fields[`${step.id}.notes`] = 'tooManyNotes';
  }
  if (Object.keys(fields).length > 0) return { fields, schema: [] };
  const result = packFromSubmission(JSON.parse(submissionText(submissionFrom(draft, base))), base, today);
  return { fields, schema: 'problems' in result ? result.problems : [] };
}
