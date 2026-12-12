import { createHash } from 'node:crypto';
import { normalizeWord } from '../../shared/normalize';
import { referencePart } from '../vocabulary/words/vocabulary-management';

export type BackfillField='part'|'meaning';
type Profile={headword:string;pos:string;cefr:string;sourceId:string;rowNumber:number;source:{title:string;version:string;sourceUrl:string;attribution:string}};
type Sense={id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:Date|null};
export type ReferenceWord={id:string;text:string;normalized:string;part:string;meaning:string;lexemeKey:string|null;lexeme:{text:string;profiles:Profile[];senses:Sense[]}|null};
type Evidence={id:string;label:string;url:string;detail:string};
type Suggestion={field:BackfillField;value:string;sources:Evidence[];token:string};
function safeUrl(value:string|null){
  try{const url=new URL(value||'');return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}
}
function suggestion(word:ReferenceWord,field:BackfillField,value:string,sources:Evidence[]):Suggestion{
  const sorted=[...sources].sort((a,b)=>a.id.localeCompare(b.id)||a.label.localeCompare(b.label));
  const token=createHash('sha256').update(JSON.stringify([word.id,word.normalized,word.lexemeKey,field,value,sorted])).digest('hex');
  return {field,value,sources:sorted,token};
}
export function referenceBackfill(word:ReferenceWord){
  const suggestions:Suggestion[]=[];
  const gaps:{field:BackfillField;reason:string}[]=[];
  const exact=word.lexeme&&normalizeWord(word.lexeme.text)===word.normalized?word.lexeme:null;
  if(word.part===''){
    const profiles=(exact?.profiles||[]).filter(p=>normalizeWord(p.headword)===word.normalized&&p.pos.trim()&&safeUrl(p.source.sourceUrl));
    const part=referencePart(word,profiles);
    if(part)suggestions.push(suggestion(word,'part',part,profiles.map(p=>({id:p.sourceId+':'+p.rowNumber,label:p.source.title+' '+p.source.version,url:safeUrl(p.source.sourceUrl),detail:[p.headword,p.pos,p.cefr,p.source.attribution].join(' · ')}))));
    else gaps.push({field:'part',reason:'缺少精确词头的可追溯词性参考'});
  }
  if(word.meaning===''){
    const senses=(exact?.senses||[]).filter(s=>s.meaning.trim()&&s.reviewedAt&&s.evidence?.trim()&&safeUrl(s.source)&&['A1','A2','B1','B2','C1','C2'].includes(s.cefr||''));
    const meanings=[...new Set(senses.map(s=>s.meaning.trim()))];
    if(meanings.length===1&&meanings[0].length<=2000){
      suggestions.push(suggestion(word,'meaning',meanings[0],senses.map(s=>({id:s.id,label:'已审核义项 · '+s.cefr,url:safeUrl(s.source),detail:s.evidence+' · 审核 '+s.reviewedAt!.toISOString()}))));
    }else gaps.push({field:'meaning',reason:meanings.length>1?'存在多个已审核义项，请人工选择或建卡':'缺少可追溯的唯一已审核释义'});
  }
  return {wordId:word.id,text:word.text,suggestions,gaps};
}
