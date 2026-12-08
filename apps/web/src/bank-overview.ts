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
