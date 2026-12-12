import {mediaTokens,validMediaTerm} from './media-vocabulary.ts';
export type FormWord={id:string;text:string;forms?:readonly string[]};
export type LemmaHint={surface:string;lemma:string};
export function formKey(text:string){return validMediaTerm(text)?mediaTokens(text).join(' '):''}
export function formLookup<T extends FormWord>(words:readonly T[]){
 const exact=new Map<string,T[]>(),variants=new Map<string,T[]>();
 function add(map:Map<string,T[]>,key:string,word:T){if(!key)return;const list=map.get(key)||[];if(!list.some(w=>w.id===word.id))list.push(word);map.set(key,list)}
 for(const word of words){
  const key=formKey(word.text);if(!key)continue;add(exact,key,word);
  if(key.includes(' '))continue;
  for(const form of word.forms||[]){const k=formKey(form);if(k&&k!==key&&!k.includes(' '))add(variants,k,word)}
 }
 return {exact,variants};
}
export function resolveForm<T extends FormWord>(lookup:ReturnType<typeof formLookup<T>>,surface:string){
 const key=formKey(surface);const exact=lookup.exact.get(key)||[];
 if(exact.length)return {kind:'exact' as const,words:exact};
 const words=lookup.variants.get(key)||[];
 return {kind:words.length===1?'recorded' as const:words.length>1?'ambiguous' as const:'unknown' as const,words};
}
export function formCandidates<T extends FormWord>(lookup:ReturnType<typeof formLookup<T>>,surface:string,hints:readonly LemmaHint[]){
 const key=formKey(surface);
 if(!key)return [];
 const exact=lookup.exact.get(key)||[],recorded=lookup.variants.get(key)||[];
 const results=new Map<string,{word:T;kind:'exact'|'recorded'|'inferred'}>();
 for(const hint of hints){if(formKey(hint.surface)!==key)continue;for(const word of lookup.exact.get(formKey(hint.lemma))||[])results.set(word.id,{word,kind:'inferred'})}
 for(const word of recorded)results.set(word.id,{word,kind:'recorded'});
 for(const word of exact)results.set(word.id,{word,kind:'exact'});
 return [...results.values()].sort((a,b)=>['exact','recorded','inferred'].indexOf(a.kind)-['exact','recorded','inferred'].indexOf(b.kind));
}
