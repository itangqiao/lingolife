import { normalizeWord } from './normalize';

export function sourceSnapshot(name:string){return / \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/.test(name)}

// Only exact headword matches qualify; reference labels remain in LexemeProfile.
export function referencePart(word:{normalized:string;part:string},profiles:{headword:string;pos:string}[]){
  if(word.part.trim())return '';
  const values=[...new Set(profiles.filter(p=>normalizeWord(p.headword)===word.normalized).map(p=>p.pos.trim()).filter(Boolean))].sort();
  const value=values.join('; ');
  return value.length<=100?value:'';
}

export function canDeleteWord(word:{mastery:string;_count:Record<string,number>;reviewSchedule:unknown;missionAnswer:unknown},legacyMistake:boolean){
  return word.mastery==='NEW'&&Object.values(word._count).every(n=>n===0)&&!word.reviewSchedule&&!word.missionAnswer&&!legacyMistake;
}
