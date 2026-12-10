export type TopicTask={id:string;title:string;level:string;status:string};
export type TopicAttempt={assetId:string;documentId:string;createdAt:string;correct:number;total:number};
export type TopicMeasures={lookedUp:number;baselineNew:number;recognizedNow:number;meaningFilledNow:number};
export type TopicStatus='insufficient'|'promising'|'review'|'observed'|'partial';
export const normalizeTopic=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/gu,' ');
export function taskTopic(task:TopicTask){const prefix=task.level+' · ';return task.title.startsWith(prefix)?task.title.slice(prefix.length).trim():task.title.trim()}
export function groupTopics(tasks:readonly TopicTask[]){
 const groups=new Map<string,{key:string;topic:string;tasks:TopicTask[]}>();
 for(const task of tasks){const topic=taskTopic(task),key=normalizeTopic(topic);if(!key)continue;const group=groups.get(key)||{key,topic,tasks:[]};group.tasks.push(task);groups.set(key,group)}
 return [...groups.values()];
}
export function summarizeTopic(attempts:readonly TopicAttempt[],measures:TopicMeasures,limited:boolean){
 const first=new Map<string,TopicAttempt>();
 for(const a of attempts){const previous=first.get(a.assetId);if(!previous||a.createdAt<previous.createdAt||a.createdAt===previous.createdAt&&a.documentId<previous.documentId)first.set(a.assetId,a)}
 const valid=[...first.values()].filter(a=>a.total>0&&a.correct>=0&&a.correct<=a.total);
 const correct=valid.reduce((n,a)=>n+a.correct,0),total=valid.reduce((n,a)=>n+a.total,0),accuracy=total?Math.round(1000*correct/total)/10:null;
 const rate=measures.baselineNew?Math.round(1000*measures.recognizedNow/measures.baselineNew)/10:null;
 const sufficient=valid.length>=2&&total>=6&&measures.baselineNew>=5;
 const status:TopicStatus=limited?'partial':!sufficient?'insufficient':correct/total<.6?'review':measures.recognizedNow/measures.baselineNew>=.6?'promising':'observed';
 return {readAssets:valid.length,correct,total,accuracy,recognitionRate:rate,status,...measures};
}
function topicFeatures(text:string){
 const tokens=normalizeTopic(text).match(/\p{Script=Han}+|[\p{L}\p{N}]+/gu)||[];
 const features=new Set<string>();
 for(const t of tokens){if(/^\p{Script=Han}+$/u.test(t)){const chars=[...t];if(chars.length===1)features.add('h:'+t);for(let i=1;i<chars.length;i++)features.add('h:'+chars[i-1]+chars[i])}else features.add('w:'+t)}
 return features;
}
function overlap(a:Set<string>,b:Set<string>){let shared=0;for(const v of a)if(b.has(v))shared++;const union=a.size+b.size-shared;return {shared,ratio:union?shared/union:0}}
export function topicSimilarity(a:string,b:string){
 const x=normalizeTopic(a),y=normalizeTopic(b);
 if(!x||!y)return {kind:'none' as const,score:0};
 if(x===y)return {kind:'exact' as const,score:100};
 const {shared,ratio}=overlap(topicFeatures(x),topicFeatures(y));
 return {kind:shared>=2&&ratio>=.6?'similar' as const:'none' as const,score:Math.round(ratio*100)};
}
export type TopicReference={topic:string;planned:number;generated:number};
export function checkDraftTopics(draft:readonly string[],history:readonly TopicReference[]){
 return draft.flatMap((topic,index)=>{
  const matches=history.flatMap(h=>{const s=topicSimilarity(topic,h.topic);return s.kind==='none'?[]:[{source:'history' as const,topic:h.topic,kind:s.kind,score:s.score,planned:h.planned,generated:h.generated}]});
  const peers=draft.slice(0,index).flatMap(p=>{const s=topicSimilarity(topic,p);return s.kind==='none'?[]:[{source:'draft' as const,topic:p,kind:s.kind,score:s.score,planned:0,generated:0}]});
  return [...peers,...matches].sort((a,b)=>b.score-a.score||a.topic.localeCompare(b.topic)).slice(0,3).map(m=>({index,topic,...{matchedTopic:m.topic,source:m.source,kind:m.kind,score:m.score,planned:m.planned,generated:m.generated}}));
 });
}
export type BodySample={assetId:string;documentId:string;title:string;text:string};
function shingles(text:string){
 const tokens=text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").match(/[a-z]+(?:['-][a-z]+)*/g)||[];
 if(tokens.length<30)return null;
 const values=new Set<string>();for(let i=0;i+4<tokens.length;i++)values.add(tokens.slice(i,i+5).join(' '));
 return {normalized:tokens.join(' '),values};
}
export function comparePublishedBodies(samples:readonly BodySample[]){
 const prepared=samples.flatMap(s=>{const body=shingles(s.text);return body?[{sample:s,body}]:[]});
 const matches:{a:{id:string;title:string};b:{id:string;title:string};kind:'exact'|'similar';score:number}[]=[];
 for(let i=0;i<prepared.length;i++)for(let j=i+1;j<prepared.length;j++){
  const a=prepared[i],b=prepared[j];if(a.sample.assetId===b.sample.assetId)continue;
  const exact=a.body.normalized===b.body.normalized;
  const {ratio,shared}=overlap(a.body.values,b.body.values);
  if(!exact&&(shared<10||ratio<.7))continue;
  matches.push({a:{id:a.sample.documentId,title:a.sample.title},b:{id:b.sample.documentId,title:b.sample.title},kind:exact?'exact':'similar',score:exact?100:Math.round(ratio*100)});
 }
 return {compared:prepared.length,totalMatches:matches.length,matches:matches.sort((a,b)=>b.score-a.score||a.a.id.localeCompare(b.a.id)||a.b.id.localeCompare(b.b.id)).slice(0,20)};
}
