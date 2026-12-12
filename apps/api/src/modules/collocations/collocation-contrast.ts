import { randomInt } from 'node:crypto';
import { topicUnits, type TopicUnit, type TopicLevel } from '../immersion/topic-vocabulary-content';
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
const pos=(s:string)=>norm(s).replace(/\.$/,'');
type Reference={unitId:string;title:string;level:string;item:TopicUnit<TopicLevel>['items'][number]};
const index=new Map<string,Reference[]>();
for(const unit of topicUnits)for(const item of unit.items){
  const key=norm(item.phrase),list=index.get(key)??[];
  list.push({unitId:unit.id,title:unit.title,level:unit.level,item});index.set(key,list);
}
export function matchContrast(row:{phrase:string;meaning:string;word:string;part:string},refs:readonly Reference[]=index.get(norm(row.phrase))??[]){
  for(const ref of refs){
    const i=ref.item;
    if(norm(i.phrase)!==norm(row.phrase)||norm(i.meaning)!==norm(row.meaning))continue;
    if(i.core&&(norm(i.core.headword)!==norm(row.word)||pos(i.core.pos)!==pos(row.part)))continue;
    if(!i.question.trim()||!i.example.trim()||!i.explanation.trim()||!/^[ABC][12]$/u.test(ref.level))continue;
    if((i.question.match(/_{3,}/gu)??[]).length!==1)continue;
    if(!Number.isInteger(i.correct)||i.correct<0||i.correct>=i.options.length||norm(i.options[i.correct])!==norm(row.phrase))continue;
    const options=i.options.map(o=>o.trim());
    if(options.length<2||options.length>4||options.some(o=>!o||o.length>200)||new Set(options.map(norm)).size!==options.length)continue;
    return {prompt:i.question,example:i.example,options,explanation:i.explanation,referenceId:ref.unitId+'/'+i.id,referenceLabel:ref.title,referenceLevel:ref.level};
  }
  return null;
}
export function shuffleContrastOptions(options:readonly string[]){
  const result=[...options];
  for(let i=result.length-1;i>0;i--){const j=randomInt(i+1);[result[i],result[j]]=[result[j],result[i]]}
  return result;
}
