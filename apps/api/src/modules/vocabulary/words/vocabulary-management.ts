import { normalizeWord } from '../../../shared/normalize';

export function sourceSnapshot(name:string){return / \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/.test(name)}

// Only exact headword matches qualify; reference labels remain in LexemeProfile.
export function referencePart(word:{normalized:string;part:string},profiles:{headword:string;pos:string}[]){
  if(word.part.trim())return '';
  const values=[...new Set(profiles.filter(p=>normalizeWord(p.headword)===word.normalized).map(p=>p.pos.trim()).filter(Boolean))].sort();
  const value=values.join('; ');
  return value.length<=100?value:'';
}

type WordReferences={mastery:string;_count:Record<string,number>;reviewSchedule:unknown;missionAnswer:unknown;breadthState?:unknown};
export function canChangeWordIdentity(word:WordReferences,legacyMistake:boolean){
  return word.mastery==='NEW'&&!word.reviewSchedule&&!word.missionAnswer&&!word.breadthState&&!legacyMistake
    &&Object.entries(word._count).every(([key,n])=>key==='banks'||n===0);
}
export function canDeleteWord(word:WordReferences,legacyMistake:boolean){
  return word._count.banks===0&&canChangeWordIdentity(word,legacyMistake);
}
