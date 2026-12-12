import {curationSenseKey} from '../senses/sense-curation';
import { validateQueueExample } from '../senses/personal-sense-examples';
type Item={wordId:string;part:string;meaning:string;example:string};
type Word={id:string;text:string;personalSenses:readonly {part:string;meaning:string;archivedAt:Date|null}[]};
export type QualityCode='existing'|'archived'|'near-duplicate'|'gloss-group'|'missing-example'|'example-format';
const comparable=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu,'');
export function inspectCurationQuality(items:readonly Item[],words:readonly Word[]){
 const byId=new Map(words.map(w=>[w.id,w]));
 const rows=items.map((item,index)=>{
  const word=byId.get(item.wordId);
  if(!word)throw Error('部分词条不属于当前词库');
  const issues:{code:QualityCode;message:string}[]=[];
  const key=curationSenseKey(item.wordId,item.part,item.meaning);
  const exact=word.personalSenses.find(s=>curationSenseKey(item.wordId,s.part,s.meaning)===key);
  if(exact)issues.push(exact.archivedAt?{code:'archived',message:'相同义项已归档；保存将跳过，请在义项库恢复或另建不同义项。'}:{code:'existing',message:'相同义项已存在；保存将跳过。'});
  const p=comparable(item.part),m=comparable(item.meaning);
  if(!exact&&p&&m&&[...word.personalSenses,...items.filter((other,i)=>i!==index&&other.wordId===item.wordId)].some(s=>comparable(s.part)===p&&comparable(s.meaning)===m))issues.push({code:'near-duplicate',message:'与其他义项的词性和释义仅有标点、空格或大小写差异，请核对。'});
  if(item.meaning.split(/[;；\n]+/u).filter(s=>s.trim()).length>=3)issues.push({code:'gloss-group',message:'包含至少三组分号或换行分隔的释义，请判断是否需要拆分。'});
  if(!item.example.trim())issues.push({code:'missing-example',message:'缺语境例句；后续补充后进入义项回忆队列。'});
  else{try{validateQueueExample(item.example,word.text)}catch(e){issues.push({code:'example-format',message:e instanceof Error?e.message:'例句格式需要核对'});}}
  return {index,wordId:item.wordId,issues};
 });
 return {rows,summary:{checked:rows.length,flagged:rows.filter(r=>r.issues.length).length,existing:rows.filter(r=>r.issues.some(i=>i.code==='existing'||i.code==='archived')).length,nearDuplicate:rows.filter(r=>r.issues.some(i=>i.code==='near-duplicate')).length,glossGroup:rows.filter(r=>r.issues.some(i=>i.code==='gloss-group')).length,missingExample:rows.filter(r=>r.issues.some(i=>i.code==='missing-example')).length,exampleFormat:rows.filter(r=>r.issues.some(i=>i.code==='example-format')).length}};
}
