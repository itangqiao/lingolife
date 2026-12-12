import { createHash } from 'node:crypto';
import type { Passage } from './reading-lab-content';

export type ReadingLabPassageEnvelope = {
  format: 1;
  passageJson: string;
  digest: string;
};

const levels = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const exactKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

/**
 * The Passage JSON is stored as a string inside the publication JSON field.
 * PostgreSQL JSONB does not preserve object-key order; this inner string does.
 * That order is part of the legacy ReadingLabSession digest contract.
 */
export function createReadingLabPassageEnvelope(passage: Passage): ReadingLabPassageEnvelope {
  const passageJson = JSON.stringify(passage);
  const envelope = { format: 1 as const, passageJson, digest: sha256(passageJson) };
  const parsed = parseReadingLabPassageEnvelope(envelope);
  if (JSON.stringify(parsed) !== passageJson) {
    throw new Error('Reading Lab passage serialization is not stable');
  }
  return envelope;
}

export function parseReadingLabPassageEnvelope(value: unknown): Passage {
  if (!record(value) || !exactKeys(value, ['format', 'passageJson', 'digest'])) {
    throw new Error('Invalid Reading Lab publication envelope');
  }
  if (value.format !== 1 || typeof value.passageJson !== 'string' ||
      value.passageJson.length === 0 || value.passageJson.length > 1_000_000 ||
      typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest)) {
    throw new Error('Invalid Reading Lab publication envelope');
  }
  if (sha256(value.passageJson) !== value.digest) {
    throw new Error('Reading Lab publication digest mismatch');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value.passageJson);
  } catch {
    throw new Error('Reading Lab passage JSON is invalid');
  }
  if (!record(parsed) || !exactKeys(parsed, [
    'id', 'level', 'title', 'zh', 'paragraphs', 'questions', 'source', 'theme',
  ])) {
    throw new Error('Reading Lab passage fields are invalid');
  }
  if (!nonEmpty(parsed.id) || parsed.id.length > 160 ||
      typeof parsed.level !== 'string' || !levels.has(parsed.level) ||
      !nonEmpty(parsed.title) || parsed.title.length > 240 ||
      typeof parsed.zh !== 'string' || parsed.zh.length > 500 ||
      !nonEmpty(parsed.source) || parsed.source.length > 500 ||
      !nonEmpty(parsed.theme) || parsed.theme.length > 160 ||
      !Array.isArray(parsed.paragraphs) || parsed.paragraphs.length < 1 ||
      parsed.paragraphs.length > 30 || !parsed.paragraphs.every(nonEmpty)) {
    throw new Error('Reading Lab passage metadata is invalid');
  }
  if (!Array.isArray(parsed.questions) || parsed.questions.length < 1 ||
      parsed.questions.length > 100) {
    throw new Error('Reading Lab questions are invalid');
  }

  const passageIds = new Set<string>();
  for (const question of parsed.questions) {
    if (!record(question) || !exactKeys(question, [
      'id', 'focus', 'quote', 'prompt', 'options', 'correct', 'explanation',
    ]) || !nonEmpty(question.id) || question.id.length > 200 ||
      !nonEmpty(question.focus) || question.focus.length > 120 ||
      !nonEmpty(question.quote) || !nonEmpty(question.prompt) ||
      !Array.isArray(question.options) || question.options.length !== 3 ||
      !question.options.every(nonEmpty) ||
      !Number.isInteger(question.correct) || (question.correct as number) < 0 ||
      (question.correct as number) > 2 || !nonEmpty(question.explanation)) {
      throw new Error('Reading Lab question is invalid');
    }
    if (passageIds.has(question.id)) {
      throw new Error('Reading Lab question IDs must be unique within a passage');
    }
    passageIds.add(question.id);
  }

  // Parsing and re-stringifying must reproduce the exact bytes used by the legacy digest.
  if (JSON.stringify(parsed) !== value.passageJson) {
    throw new Error('Reading Lab passage JSON is not canonical');
  }
  return parsed as unknown as Passage;
}

/** New independent materials use UUIDs, separated from stable legacy curriculum IDs. */
export function isIndependentReadingLabId(id:string){
 return /^cms:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
}
export function isReadingLabDraft(value:unknown){return record(value)&&value.kind==='reading-lab-draft'}
export function isReadingLabPublication(value:unknown){return record(value)&&value.kind==='reading-lab-published'}
const focusTypes=new Set(['detail','sequence','purpose','main-idea','cause','thesis','evidence','concession','counterargument','inference','implication']);
const normalized=(s:string)=>s.normalize('NFKC').replace(/\s+/gu,' ').trim().toLowerCase();
/** Stronger creation checks do not retroactively invalidate immutable legacy snapshots. */
export function validateIndependentReadingLabContent(passage:Passage){
 if(!isIndependentReadingLabId(passage.id))return;
 const body=normalized(passage.paragraphs.join('\n\n'));
 for(const question of passage.questions){
  if(!focusTypes.has(question.focus))throw Error('理解题考查维度无效');
  if(!body.includes(normalized(question.quote)))throw Error('理解题原文引用必须出现在正文中');
  if(new Set(question.options.map(normalized)).size!==3)throw Error('理解题选项不能重复');
 }
}
