import nlp from 'compromise';
import { normalizeStoryTerm } from '../modules/story/story-forms';

export type MorphToken={text:string;lemma:string|null;pos:string|null;tags:string[]};
const tokenPattern=/[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
const single=/^[a-z]+(?:['-][a-z]+)*$/;
type Transform={noun:{toSingular:(word:string,model:unknown)=>string};verb:{toInfinitive:(word:string,model:unknown,tense?:string)=>string};adjective:{fromComparative:(word:string,model:unknown)=>string;fromSuperlative:(word:string,model:unknown)=>string}};
function posOf(tags:string[]){
 const has=(t:string)=>tags.includes(t);
 if(has('ProperNoun')||has('Person')||has('Place')||has('Organization'))return null;
 if(has('Modal'))return 'modal auxiliary';
 if(has('Copula'))return 'be-verb';
 if(has('Pronoun'))return 'pronoun';
 if(has('Determiner'))return 'determiner';
 if(has('Preposition'))return 'preposition';
 if(has('Conjunction'))return 'conjunction';
 const candidates=[has('Noun')?'noun':null,has('Verb')?'verb':null,has('Adjective')?'adjective':null,has('Adverb')?'adverb':null].filter(Boolean);
 return candidates.length===1?candidates[0]:null;
}
/** Library POS predictions/lemmas are advisory, never a resolved contextual sense. */
export function analyzeMorphology(text:string):MorphToken[]{
 const tokens:MorphToken[]=[];
 // Sentence-local alignment: preserve the existing regex token denominator even if NLP splits contractions.
 for(const segment of text.split(/(?<=[.!?])\s+|\n+/u)){
  const matches=[...segment.matchAll(tokenPattern)];
  if(!matches.length)continue;
  const fallback=matches.map(m=>({text:normalizeStoryTerm(m[0]),lemma:null,pos:null,tags:[]} as MorphToken));
  try{
   const doc=nlp(segment);
   // These transform methods are part of the pinned library implementation, not stable public APIs.
   // Keep access here, guarded by tests; fall back to exact matching on API or tokenization mismatch.
   const world=nlp.world() as unknown as {methods:{two:{transform:Transform}};model:unknown};
   const transform=world.methods.two.transform,model=world.model;
   const byOffset=new Map<number,{normal:string;tags:string[]}>();
   let cursor=0;
   for(const t of doc.termList()){
    if(!t.text)continue; // implicit contraction expansions have no source span
    const start=segment.indexOf(t.text,cursor);
    if(start<0)continue;
    cursor=start+t.text.length;
    const found=[...t.text.matchAll(tokenPattern)];
    if(found.length===1){const m=found[0];byOffset.set(start+(m.index??0),{normal:normalizeStoryTerm(m[0]),tags:[...(t.tags||[])]})}
   }
   for(const [i,m] of matches.entries()){
    const token=fallback[i],term=byOffset.get(m.index!);
    if(!term||term.normal!==token.text)continue;
    const tags=term.tags,pos=posOf(tags),word=token.text;
    let root=word;
    if(pos==='noun'&&tags.includes('Plural'))root=transform.noun.toSingular(word,model);
    else if(pos==='verb'||pos==='be-verb'){
     const tense=['Gerund','PastTense','Participle','PresentTense'].find(t=>tags.includes(t));
     if(tense||pos==='be-verb')root=transform.verb.toInfinitive(word,model,tense);
    }else if(pos==='adjective'){
     if(tags.includes('Comparative'))root=transform.adjective.fromComparative(word,model);
     else if(tags.includes('Superlative'))root=transform.adjective.fromSuperlative(word,model);
    }
    const lemma=typeof root==='string'?normalizeStoryTerm(root):word;
    fallback[i]={text:word,lemma:lemma!==word&&single.test(lemma)?lemma:null,pos,tags};
   }
  }catch{ /* Keep exact source tokens if a linguistic prediction cannot be aligned or produced. */ }
  tokens.push(...fallback);
 }
 return tokens;
}
export function morphologyKeys(tokens:MorphToken[]){
 return [...new Set(tokens.flatMap(t=>t.lemma?[t.text,t.lemma]:[t.text]))];
}
