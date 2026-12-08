import type { VocabularyTag } from './vocabulary-tags';

export type Mastery = 'NEW' | 'PASSIVE' | 'LEARNING' | 'ACTIVE';
export type OverviewWord = {id:string;text:string;meaning:string;mastery:Mastery};
export type OverviewBank<W extends OverviewWord> = {id:string;words:W[]};

export function overviewWords<W extends OverviewWord>(
  banks:OverviewBank<W>[], scope:string, tags:ReadonlyMap<string,VocabularyTag[]>
):W[]{
  const selected=scope.startsWith('bank:')?banks.filter(b=>'bank:'+b.id===scope):banks;
  const unique=new Map<string,W>();
  for(const bank of selected) for(const word of bank.words){
    if(scope.startsWith('exam:')&&!tags.get(word.id)?.some(tag=>tag.key===scope))continue;
    unique.set(word.id,word);
  }
  return [...unique.values()].sort((a,b)=>a.text.localeCompare(b.text,'en',{sensitivity:'base'})||a.id.localeCompare(b.id));
}

export function masteryCounts(words:OverviewWord[]){
  const counts:Record<Mastery,number>={NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0};
  for(const word of words)counts[word.mastery]++;
  return counts;
}

export function filterOverview<W extends OverviewWord>(words:W[],mastery:Mastery|'all',search:string):W[]{
  const query=search.trim().toLowerCase();
  return words.filter(w=>(mastery==='all'||w.mastery===mastery)&&`${w.text} ${w.meaning}`.toLowerCase().includes(query));
}

export const qualityFields = ['part','meaning','phonetic','example'] as const;
export type QualityField = typeof qualityFields[number];
export type QualityWord = OverviewWord & Record<QualityField,string>;

export function missingQuality(word:QualityWord,field:QualityField){
  return !word[field].trim();
}

export function qualityCounts(words:readonly QualityWord[]){
  const missing:Record<QualityField,number>={part:0,meaning:0,phonetic:0,example:0};
  let incomplete=0;
  for(const word of words){
    let hasGap=false;
    for(const field of qualityFields)if(missingQuality(word,field)){missing[field]++;hasGap=true}
    if(hasGap)incomplete++;
  }
  return {missing,incomplete,complete:words.length-incomplete};
}

export function filterQuality<W extends QualityWord>(words:W[],field:QualityField|'all'|'incomplete'){
  return field==='all'?words:words.filter(w=>field==='incomplete'?qualityFields.some(f=>missingQuality(w,f)):missingQuality(w,field));
}

// A read-only review export, distinct from a full database backup or import format.
export function vocabularyReviewExport(words:readonly QualityWord[],scope:string,tags:ReadonlyMap<string,VocabularyTag[]>){
  return {format:'lingolife-vocabulary-review-v1',scope,count:words.length,words:words.map(w=>({
    id:w.id,text:w.text,part:w.part,meaning:w.meaning,phonetic:w.phonetic,example:w.example,mastery:w.mastery,
    collections:(tags.get(w.id)??[]).filter(t=>t.kind!=='exam').map(t=>({key:t.key,name:t.detail})),
    missing:qualityFields.filter(f=>missingQuality(w,f))
  }))};
}
