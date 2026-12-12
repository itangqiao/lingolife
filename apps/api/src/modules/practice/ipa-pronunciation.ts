import { createHash } from 'node:crypto';
import { normalizeWord } from '../../shared/normalize';

const commit='972cd67dd5f96bc5660e28070cde26e3928abcd7';
const root='https://github.com/open-dict-data/ipa-dict';
export const pronunciationSources=[
  {id:'ipa-dict-en-GB-'+commit,locale:'en-GB',file:'en_UK.txt',blobSha:'f33a9d08cba10e434e20b0a6d417857e11680030',title:'ipa-dict · English (Received Pronunciation)',version:commit,sourceUrl:root+'/blob/'+commit+'/data/en_UK.txt',license:'GPL 3.0 (upstream ipacards, as credited in ipa-dict README); retain original license/attribution on redistribution',attribution:'open-dict-data/ipa-dict; derived from leoboiko/ipacards; '+root+'/blob/'+commit+'/README.md'},
  {id:'ipa-dict-en-US-'+commit,locale:'en-US',file:'en_US.txt',blobSha:'f7cdfe30714777ad3f928977586e7425881687b4',title:'ipa-dict · English (General American)',version:commit,sourceUrl:root+'/blob/'+commit+'/data/en_US.txt',license:'MIT (as credited in ipa-dict README); retain copyright/license notice and upstream attribution',attribution:'open-dict-data/ipa-dict; based on lingz/cmudict-ipa, stress marks via kylebgorman/syllabify; '+root+'/blob/'+commit+'/README.md'}
] as const;
export type PronunciationSource=typeof pronunciationSources[number];
export type IpaRow={rowNumber:number;headword:string;ipa:string[]};
export function gitBlobSha(bytes:Buffer){return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')}
export function parseIpa(text:string){
  const rows:IpaRow[]=[];let skipped=0;
  for(const [i,line] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
    if(!line.trim())continue;
    const fields=line.split('\t'),headword=fields[0]?.trim()||'';
    const variants=(fields[1]||'').split(',').map(x=>x.trim());
    if(fields.length!==2||!headword||headword.length>200||/[\u0000-\u001f\u007f]/u.test(headword)||!variants.length||variants.some(v=>v.length>200||!/^\/[^/\r\n]+\/$/u.test(v)||/[\u0000-\u001f\u007f]/u.test(v))){skipped++;continue}
    rows.push({rowNumber:i+1,headword,ipa:[...new Set(variants)]});
  }
  return {rows,skipped};
}
export function readIpaSource(bytes:Buffer,source:PronunciationSource){
  if(gitBlobSha(bytes)!==source.blobSha)throw Error('Source checksum mismatch: '+source.file+'; download the pinned original bytes');
  return parseIpa(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function matchIpaRows(rows:readonly IpaRow[],lexemes:readonly {normalized:string;text:string}[]){
  const lookup=new Map<string,string[]>();
  for(const l of lexemes){const key=normalizeWord(l.text),keys=lookup.get(key)||[];keys.push(l.normalized);lookup.set(key,keys)}
  return rows.flatMap(row=>{
    const keys=lookup.get(normalizeWord(row.headword));
    // Ambiguous normalization must never guess a shared lexeme.
    return keys?.length===1?[{...row,lexemeKey:keys[0]}]:[];
  });
}
export function pronunciationSummary(rows:readonly {locale:string;ipa:string[]}[]){
  const groups=new Map<string,Set<string>>();
  for(const row of rows){
    if(row.locale!=='en-GB'&&row.locale!=='en-US')continue;
    const group=groups.get(row.locale)||new Set<string>();
    for(const v of row.ipa)group.add(v);
    groups.set(row.locale,group);
  }
  const text=['en-GB','en-US'].flatMap(locale=>{const group=groups.get(locale);return group?.size?[(locale==='en-GB'?'UK ':'US ')+[...group].join(', ')]:[]}).join('; ');
  return text.length<=200?text:'';
}
