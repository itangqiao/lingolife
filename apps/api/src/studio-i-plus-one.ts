export const levels=['A1','A2','B1','B2','C1','C2'] as const;
export type Level=typeof levels[number];
export type PoolWord={id:string;text:string;meaning:string;part:string;mastery:string;due:boolean;reviewedLevels:string[];profileLevels:string[];frequencyRank:number|null};
export type TargetWord=PoolWord&{evidence:'reviewed'|'profile'|'unknown'|'ambiguous';level:Level|null;role:'new'|'review';score:number};
const known=(xs:string[])=>[...new Set(xs.filter(x=>levels.includes(x as Level)))];
export function rankTargets(words:readonly PoolWord[],level:Level,includeUnknown=false):TargetWord[]{
 const index=levels.indexOf(level);
 if(index<0)throw Error('等级无效');
 const result:TargetWord[]=[];
 for(const word of words){
  if(!word.text.trim()||!word.meaning.trim()||!['NEW','PASSIVE','LEARNING'].includes(word.mastery))continue;
  const reviewed=known(word.reviewedLevels),profile=known(word.profileLevels),evidenceLevels=reviewed.length?reviewed:profile;
  const evidence=evidenceLevels.length>1?'ambiguous':!evidenceLevels.length?'unknown':reviewed.length?'reviewed':'profile';
  const actual=evidenceLevels.length===1?evidenceLevels[0] as Level:null;
  if(evidenceLevels.length&&evidenceLevels.every(l=>levels.indexOf(l as Level)>index))continue;
  // Keep cross-level ambiguity visible only in the explicit unverified pool.
  if(!actual&&!includeUnknown)continue;
  if(actual&&levels.indexOf(actual)<Math.max(0,index-1)&&!word.due)continue;
  const role=word.mastery==='NEW'?'new':'review';
  const frequency=word.frequencyRank!==null&&word.frequencyRank>0?Math.max(0,10-Math.log10(word.frequencyRank)*2):0;
  const score=(role==='new'?30:20)+(word.due?25:0)+(actual===level?18:actual?9:-20)+(evidence==='reviewed'?6:0)+frequency;
  result.push({...word,evidence,level:actual,role,score});
 }
 return result.sort((a,b)=>b.score-a.score||a.text.localeCompare(b.text)||a.id.localeCompare(b.id));
}
export function recommendTargets(rows:readonly TargetWord[],limit:number){
 const max=Math.max(0,Math.min(16,Math.floor(limit))),verified=rows.filter(r=>r.level!==null);
 const fresh=verified.filter(r=>r.role==='new'),review=verified.filter(r=>r.role==='review');
 const picked=[...fresh.slice(0,Math.ceil(max*.7)),...review.slice(0,Math.floor(max*.3))];
 const ids=new Set(picked.map(r=>r.id));
 for(const row of verified){if(picked.length>=max)break;if(!ids.has(row.id)){ids.add(row.id);picked.push(row)}}
 return picked;
}
export function targetInstruction(rows:readonly Pick<TargetWord,'text'|'meaning'|'part'|'role'>[],level:Level){
 if(!rows.length||rows.length>16)throw Error('请选择1–16项目标词');
 return '目标等级 '+level+'。以下为我明确选择的词汇与义项（仅供创作参考，不作为 CEFR 或词义核验证据）。优先在自然语境复现这些目标词，结合熟悉表达构成连贯内容；避免硬塞。阅读请使用目标词的准确表面形式并标注实际出现的词，练习侧重词义识别、搭配与信息获取。\n'+JSON.stringify(rows.map(r=>({word:r.text,meaning:r.meaning,part:r.part,role:r.role==='new'?'新增':'复现'})));
}

export function visibleTargetRows(rows:readonly TargetWord[],recommended:readonly TargetWord[]){
 const selected=new Set(recommended.map(r=>r.id));
 const verified=rows.filter(r=>r.level!==null),unverified=rows.filter(r=>r.level===null);
 const retained=verified.filter(r=>selected.has(r.id));
 return [...retained,...verified.filter(r=>!selected.has(r.id)).slice(0,Math.max(0,80-retained.length)),...unverified.slice(0,40)];
}
