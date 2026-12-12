import type { VocabularyTag } from '../../vocabulary/model/vocabulary-tags';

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
export type QualityFilter = QualityField|'all'|'incomplete'|'complete';
export type QualityWord = OverviewWord & Record<QualityField,string>;

export function missingQuality(word:QualityWord,field:QualityField){
  return !word[field].trim();
}

export function missingQualityFields(word:QualityWord):QualityField[]{
  return qualityFields.filter(field=>missingQuality(word,field));
}

export function qualityByBank<W extends QualityWord>(banks:readonly OverviewBank<W>[]){
  return banks.map(bank=>{
    const words=[...new Map(bank.words.map(word=>[word.id,word])).values()];
    return {id:bank.id,total:words.length,...qualityCounts(words)};
  });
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

export function filterQuality<W extends QualityWord>(words:W[],field:QualityFilter){
  return field==='all'?words:words.filter(w=>field==='complete'?missingQualityFields(w).length===0:field==='incomplete'?missingQualityFields(w).length>0:missingQuality(w,field));
}

// A read-only review export, distinct from a full database backup or import format.
export function vocabularyReviewExport(words:readonly QualityWord[],scope:string,tags:ReadonlyMap<string,VocabularyTag[]>){
  return {format:'lingolife-vocabulary-review-v1',scope,count:words.length,words:words.map(w=>({
    id:w.id,text:w.text,part:w.part,meaning:w.meaning,phonetic:w.phonetic,example:w.example,mastery:w.mastery,
    collections:(tags.get(w.id)??[]).filter(t=>t.kind!=='exam').map(t=>({key:t.key,name:t.detail})),
    missing:missingQualityFields(w)
  }))};
}

/** Read-only POS facets. Raw imported/user-authored labels remain untouched. */
export const posFacets = [
  {id:'noun',label:'名词 n.'},{id:'verb',label:'动词 v.'},
  {id:'adjective',label:'形容词 adj.'},{id:'adverb',label:'副词 adv.'},
  {id:'pronoun',label:'代词 pron.'},{id:'preposition',label:'介词 prep.'},
  {id:'conjunction',label:'连词 conj.'},{id:'determiner',label:'限定词 det.'},
  {id:'numeral',label:'数词 num.'},{id:'interjection',label:'感叹词 interj.'},
  {id:'phrase',label:'短语'},{id:'other',label:'其他 / 待核对'},{id:'missing',label:'缺失词性'}
] as const;
export type PosFacet = typeof posFacets[number]['id'];
const posAliases:Record<string,PosFacet>={
  n:'noun',noun:'noun',nouns:'noun','名词':'noun',
  v:'verb',vt:'verb',vi:'verb',verb:'verb',verbs:'verb','transitive verb':'verb','intransitive verb':'verb','auxiliary verb':'verb','modal verb':'verb','动词':'verb','及物动词':'verb','不及物动词':'verb','助动词':'verb','情态动词':'verb',
  adj:'adjective',a:'adjective',adjective:'adjective','形容词':'adjective',
  adv:'adverb',adverb:'adverb','副词':'adverb',
  pron:'pronoun',pronoun:'pronoun','代词':'pronoun',
  prep:'preposition',preposition:'preposition','介词':'preposition',
  conj:'conjunction',conjunction:'conjunction','连词':'conjunction',
  det:'determiner',determiner:'determiner',art:'determiner',article:'determiner','限定词':'determiner','冠词':'determiner',
  num:'numeral',numeral:'numeral',number:'numeral','数词':'numeral',
  int:'interjection',interj:'interjection',interjection:'interjection','感叹词':'interjection',
  phr:'phrase',phrase:'phrase',idiom:'phrase','phrasal verb':'phrase','短语':'phrase','习语':'phrase','动词短语':'phrase'
};
export function classifyPart(raw:string):PosFacet[]{
  if(!raw.trim())return ['missing'];
  const found=new Set<PosFacet>();
  const segments=raw.normalize('NFKC').toLowerCase().split(/[;,/|、+&]+/u).map(s=>s.trim()).filter(Boolean);
  for(const segment of segments){
    const clean=segment.replace(/\.+$/u,'').replace(/\s+/gu,' ').trim();
    if(Object.hasOwn(posAliases,clean)){found.add(posAliases[clean]);continue}
    // Abbreviations separated by spaces or periods, e.g. "n. v." or "n.v.".
    const tokens=clean.split(/[.\s]+/u).filter(Boolean);
    if(tokens.length>1&&tokens.every(t=>Object.hasOwn(posAliases,t))){
      for(const token of tokens)found.add(posAliases[token]);
    }else found.add('other');
  }
  return found.size?[...found]:['other'];
}
export function posCounts(words:readonly {part:string}[]){
  const counts=Object.fromEntries(posFacets.map(p=>[p.id,0])) as Record<PosFacet,number>;
  for(const word of words)for(const facet of classifyPart(word.part))counts[facet]++;
  return counts;
}
export function filterPos<W extends {part:string}>(words:W[],facet:PosFacet|'all'):W[]{
  return facet==='all'?words:words.filter(w=>classifyPart(w.part).includes(facet));
}

export function posMasteryMatrix(words:readonly {id:string;part:string;mastery:string}[]){
 const rows=posFacets.map(facet=>({...facet,NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0,unavailable:0,total:0}));
 const index=new Map(rows.map(row=>[row.id,row]));
 const unique=new Map(words.map(word=>[word.id,word]));
 for(const word of unique.values()){
  for(const facet of classifyPart(word.part)){
   const row=index.get(facet)!;row.total++;
   const mastery=word.mastery;
   if(mastery==='NEW'||mastery==='PASSIVE'||mastery==='LEARNING'||mastery==='ACTIVE')row[mastery]++;
   else row.unavailable++;
  }
 }
 return rows;
}
