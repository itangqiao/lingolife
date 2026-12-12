import { createHash } from 'node:crypto';
import { normalizeWord } from '../../../shared/normalize';

export type CurationProfile={headword:string;pos:string;cefr:string;sourceId:string;source:{title:string;version:string;sourceUrl:string;attribution:string}};
export type CurationSense={id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:Date|null};
export function buildCurationReferences(normalized:string,profiles:CurationProfile[],senses:CurationSense[]){
  const unique=new Map<string,CurationProfile>();
  for(const p of profiles){
    if(normalizeWord(p.headword)!==normalized||!p.pos.trim())continue;
    unique.set(JSON.stringify([p.sourceId,p.pos,p.cefr]),p);
  }
  return {
    profiles:[...unique.values()].sort((a,b)=>a.pos.localeCompare(b.pos)||a.cefr.localeCompare(b.cefr)||a.sourceId.localeCompare(b.sourceId)),
    senses:senses.filter(s=>s.meaning.trim()).map(s=>({...s,reviewed:!!(s.cefr&&s.source&&s.evidence&&s.reviewedAt)})).sort((a,b)=>a.meaning.localeCompare(b.meaning)||a.id.localeCompare(b.id))
  };
}
export function mergeWordPartSummary(existing:string,added:string){
  const next=added.trim().replace(/\s+/gu,' ');
  if(!next)return existing;
  const parts=existing.split(/[;；,，、\n]+/u).map(x=>x.trim()).filter(Boolean);
  if(parts.some(x=>x.toLocaleLowerCase('en-US')===next.toLocaleLowerCase('en-US')))return existing;
  return [...parts,next].join('; ');
}
const normalizedSenseField=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function curationSenseKey(wordId:string,part:string,meaning:string){return JSON.stringify([wordId,normalizedSenseField(part),normalizedSenseField(meaning)])}
export function newCurationItems<T extends {wordId:string;part:string;meaning:string}>(items:readonly T[],existing:readonly {wordId:string;part:string;meaning:string}[]){
 const seen=new Set(existing.map(s=>curationSenseKey(s.wordId,s.part,s.meaning)));
 return items.filter(item=>{const key=curationSenseKey(item.wordId,item.part,item.meaning);if(seen.has(key))return false;seen.add(key);return true});
}
export function normalizeCurationItems(items:{wordId:string;part:string;meaning:string;example?:string}[]){
  const seen=new Set<string>();
  return items.map(item=>{
    const wordId=item.wordId.trim(),part=item.part.trim(),meaning=item.meaning.trim(),example=(item.example||'').trim();
    if(!wordId||!part||!meaning)throw new Error('每条义项都需要词条、词性和具体释义');
    if(part.length>100||meaning.length>2000||example.length>4000)throw new Error('义项资料超过字段长度限制');
    const key=curationSenseKey(wordId,part,meaning);
    const fingerprint=createHash('sha256').update(JSON.stringify([part,meaning])).digest('hex');
    if(seen.has(key))throw new Error('本批次包含重复的词性与释义');
    seen.add(key);
    return {wordId,part,meaning,example,fingerprint};
  });
}

// Group each word's submitted POS values so a batch updates and counts a word once.
export function groupCurationParts(items:readonly {wordId:string;part:string}[]){
  const grouped=new Map<string,string[]>();
  for(const {wordId,part} of items){
    const parts=grouped.get(wordId)||[];
    parts.push(part);grouped.set(wordId,parts);
  }
  return [...grouped.entries()].sort(([a],[b])=>a.localeCompare(b));
}

export type DictionaryCurationCandidate={part:string;meaning:string;snapshotId:string;sourceLine:string};
// Only an explicit POS prefix on the same source line is evidence of the pairing.
// Preserve a gloss group intact: punctuation is insufficient evidence of separate senses.
export function dictionaryCurationCandidates(translation:string,snapshotId:string,options:{uncapped?:boolean}={}):DictionaryCurationCandidate[]{
 const rows:DictionaryCurationCandidate[]=[],seen=new Set<string>();
 for(const raw of translation.replace(/\\n/g,'\n').split(/\r?\n/)){
  const line=raw.trim();
  const match=line.match(/^(n|v|vt|vi|adj|adv|prep|conj|pron|det|num|int|interj|art|aux|modal)\.(?=\s|[\u3400-\u9fff])\s*(.+)$/iu);
  if(!match)continue;
  const part=match[1].toLowerCase()+'.',meaning=match[2].trim();
  if(!meaning||meaning.length>2000||!/[\u3400-\u9fff]/u.test(meaning))continue;
  // A second POS marker on the same line makes the boundary ambiguous.
  if(/(?:^|[\s\p{P}])(?:n|v|vt|vi|adj|adv|prep|conj|pron|det|num|int|interj|art|aux|modal)\./iu.test(meaning))continue;
  const key=JSON.stringify([part,meaning]);if(seen.has(key))continue;
  seen.add(key);rows.push({part,meaning,snapshotId,sourceLine:line});
  if(!options.uncapped&&rows.length>=20)break;
 }
 return rows;
}
