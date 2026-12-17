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

/** A title as a key's tail: Latin letters with their marks taken off, the
    first four words. A title in another script has none, and gets null. */
function slug(title: string): string | null {
  const folded = title
    .replace(/[łŁ]/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/[øØ]/g, 'o')
    .replace(/[đĐ]/g, 'd')
    .replace(/[æÆ]/g, 'ae')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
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

/** The file a draft sends. `base` is the pack being updated, if any. */
export function submissionFrom(draft: Draft, base?: BundledPack): Submission {
  const { cc, source } = draft;
  const baseText: PackTexts = base?.texts[base.pack.source] ?? {};
  const used = new Set<string>(
    base ? [...base.pack.steps.map(({ key }) => key), ...base.pack.institutions, ...Object.keys(base.pack.renamed), ...Object.values(base.pack.renamed), ...base.pack.retired] : [],
  );
  const states = draft.steps.map((step) => stepState(step, base));
  const keys = draft.steps.map((step, index) => (states[index] === 'kept' && step.key ? step.key : null));

  const renamed: Record<string, string> = {};
  draft.steps.forEach((step, index) => {
    if (keys[index]) return;
    let key: string;
    if (states[index] === 'changed' && step.key) {
      key = bumped(step.key, used);
      renamed[step.key] = key;
      for (const [from, to] of Object.entries(base?.pack.renamed ?? {})) if (to === step.key) renamed[from] = key;
    } else {
      key = free(`${cc}-legal-${slug(step.title) ?? index + 1}`, used);
    }
    used.add(key);
    keys[index] = key;
  });

  const sourceText: Record<string, string> = {};
  for (const field of FIXED) sourceText[field] = draft[field].trim();
  const steps: PackStep[] = draft.steps.map((step, index) => {
    const key = keys[index] as string;
    const [note, secondNote] = notesOf(step.notes);
    sourceText[`${key}.title`] = step.title.trim();
    if (note) sourceText[`${key}.note`] = note;
    if (secondNote) sourceText[`${key}.secondNote`] = secondNote;
    return { key, ...(note && { note: true }), ...(secondNote && { secondNote: true }) };
  });
  const institutions = base?.pack.institutions ?? [];
  for (const key of institutions) {
    for (const part of ['name', 'note']) {
      const id = `${key}.${part}`;
      if (baseText[id] !== undefined) sourceText[id] = baseText[id];
    }
  }

  const kept = new Set(keys);
  const retired = (base?.pack.steps ?? []).map(({ key }) => key).filter((key) => !kept.has(key) && !(key in renamed));

  /* A changed caveat, marker note, sources or name keeps its key, so the
     translation of the old wording has to be left out by hand: the file
     carries that language without it. Languages with nothing changed stay
     out of the file, and packFromSubmission keeps them as they are. */
  const texts: Record<string, Record<string, string>> = { [source]: sourceText };
  const changedFixed = FIXED.filter((field) => base && sourceText[field] !== (baseText[field] ?? '').trim());
  for (const [language, text] of Object.entries(base?.texts ?? {})) {
    if (language === source || !changedFixed.some((field) => field in text)) continue;
    texts[language] = Object.fromEntries(Object.entries(text).filter(([id]) => id in sourceText && !(changedFixed as string[]).includes(id)));
  }

  return { pack: { key: cc, source, steps, institutions, renamed, retired }, texts };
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
