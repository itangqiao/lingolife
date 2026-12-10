export const JOINT_PLAN_KEY='lingolife.joint.plan.v1';
export type JointSnapshot={version:1;since:string;total:number;sprintMinutes:number;sprintTarget:number;ids:string[];reinforcement:number;secondsPerWord:number};
export type ProgressEvent={id:string;wordId:string;createdAt:string;activeMillis?:number|null};
export type JointProgress={since:string;asOf:string;closed:boolean;reviews:(ProgressEvent&{correct:boolean})[];breadth:(ProgressEvent&{action:string;before:string;after:string})[];truncated:boolean};
type Sample={id:string;wordId:string;milliseconds:number};
const validTime=(s:unknown):s is string=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const count=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
export function decodeJointSnapshot(raw:string|null):JointSnapshot|null{
 if(raw===null)return null;
 const p=JSON.parse(raw);
 if(!p||p.version!==1||!validTime(p.since)||![5,10,20,30].includes(p.total)||![0,5,10,20,30].includes(p.sprintMinutes)||p.sprintMinutes>p.total||!count(p.sprintTarget,100)||(!p.sprintMinutes&&p.sprintTarget!==0)||!Array.isArray(p.ids)||p.ids.length>10||p.ids.some((id:unknown)=>typeof id!=='string'||!id.trim()||id.length>200)||new Set(p.ids).size!==p.ids.length||!count(p.reinforcement,p.ids.length)||typeof p.secondsPerWord!=='number'||!Number.isFinite(p.secondsPerWord)||p.secondsPerWord<10||p.secondsPerWord>4320||p.ids.length*p.secondsPerWord>(p.total-p.sprintMinutes)*60||(!p.sprintTarget&&!p.ids.length))throw Error('本机联合计划格式无效');
 return p;
}
export function summarizeJointProgress(plan:JointSnapshot,data:JointProgress,reviewSamples:readonly Sample[],breadthSamples:readonly Sample[]){
 if(data.since!==plan.since||!validTime(data.asOf)||data.asOf<plan.since)throw Error('计划观察时间不匹配');
 const within=(e:ProgressEvent)=>validTime(e.createdAt)&&e.createdAt>plan.since&&e.createdAt<=data.asOf;
 const target=new Set(plan.ids),reviews=new Map<string,JointProgress['reviews'][number]>();
 for(const e of [...data.reviews].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)))if(target.has(e.wordId)&&within(e)&&!reviews.has(e.wordId))reviews.set(e.wordId,e);
 const breadth=[...new Map(data.breadth.filter(e=>within(e)&&['known','later'].includes(e.action)).map(e=>[e.id,e])).values()];
 const timing=(events:readonly ProgressEvent[],samples:readonly Sample[])=>{
  const byId=new Map(samples.filter(s=>Number.isSafeInteger(s.milliseconds)&&s.milliseconds>=1000&&s.milliseconds<=3600000).map(s=>[s.id,s]));
  let ms=0,timed=0;for(const e of events){const s=byId.get(e.id);const duration=e.activeMillis??(s?.wordId===e.wordId?s.milliseconds:null);if(typeof duration==='number'&&Number.isSafeInteger(duration)&&duration>=1000&&duration<=3600000){ms+=duration;timed++}}
  return {milliseconds:timed?ms:null,timed,records:events.length};
 };
 const completed=plan.ids.filter(id=>reviews.has(id)),remaining=plan.ids.filter(id=>!reviews.has(id));
 const rt=timing([...reviews.values()],reviewSamples),bt=timing(breadth,breadthSamples);
 return {reviewed:completed.length,reinforced:plan.ids.slice(0,plan.reinforcement).filter(id=>reviews.has(id)).length,correct:[...reviews.values()].filter(e=>e.correct).length,remaining,sprintWords:new Set(breadth.map(e=>e.wordId)).size,promoted:new Set(breadth.filter(e=>e.action==='known'&&e.before==='NEW'&&e.after==='PASSIVE').map(e=>e.wordId)).size,reviewTime:rt,sprintTime:bt,totalMilliseconds:rt.milliseconds===null&&bt.milliseconds===null?null:(rt.milliseconds??0)+(bt.milliseconds??0)};
}
