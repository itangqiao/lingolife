// Provisional explain adapter: endpoint is shown in the product illustration.
 // Verify exact explain request/response contract against the official documentation before release.
export type EudicEntry={word:string;phonetic:string;meaning:string;examples:{text:string;translation:string}[];synonyms:string[];antonyms:string[]};
type Obj=Record<string,unknown>;
function obj(v:unknown):Obj|null{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Obj:null}
function text(v:unknown,max=8000){return typeof v==='string'?v.trim().slice(0,max):''}
function first(o:Obj,keys:string[],max=8000){for(const key of keys){const s=text(o[key],max);if(s)return s}return ''}
export function lookupTerm(value:unknown):string|null{
 if(typeof value!=='string')return null;
 const s=value.normalize('NFKC').trim().replace(/[‘’]/g,"'").replace(/\s+/g,' ');
 return s.length<=100&&/^[a-zA-Z]+(?:[ .'-][a-zA-Z]+)*$/.test(s)?s:null;
}
export function explainUrl(word:string):URL{
 const url=new URL('https://api.frdic.com/api/open/v1/dicts/explain');
 url.searchParams.set('language','en');url.searchParams.set('word',word);return url;
}
function related(value:unknown){return Array.isArray(value)?[...new Set(value.map(v=>text(v,100)).filter(Boolean))].slice(0,30):[]}
export function parseExplain(payload:unknown,word:string):EudicEntry|null{
 const root=obj(payload);if(!root)return null;
 const source=Object.hasOwn(root,'data')?root.data:root;
 const candidates=Array.isArray(source)?source.map(obj).filter((v):v is Obj=>!!v):[obj(source)].filter((v):v is Obj=>!!v);
 const matching=candidates.filter(o=>{const w=first(o,['word','headword'],100);return w&&w.toLowerCase()===word.toLowerCase()});
 const entry=matching.length===1?matching[0]:candidates.length===1&&!first(candidates[0],['word','headword'],100)?candidates[0]:null;
 if(!entry)return null;
 const meaning=first(entry,['exp','meaning','explanation','translation']);
 if(!meaning)return null;
 const rawExamples=entry.examples??entry.sentences;
 const examples=Array.isArray(rawExamples)?rawExamples.slice(0,20).flatMap(item=>{
  if(typeof item==='string'){const s=text(item,2000);return s?[{text:s,translation:''}]:[]}
  const e=obj(item);if(!e)return [];
  const src=first(e,['text','sentence','src'],2000);return src?[{text:src,translation:first(e,['translation','trans'],2000)}]:[];
 }):[];
 return {word:first(entry,['word','headword'],100)||word,phonetic:first(entry,['phon','phonetic'],200),meaning,examples,synonyms:related(entry.synonyms),antonyms:related(entry.antonyms)};
}
