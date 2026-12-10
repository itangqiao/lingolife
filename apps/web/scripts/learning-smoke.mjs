import {pathToFileURL} from 'node:url';
import {recognitionQueue,recognitionHistory} from './learning-smoke-recognition.mjs';

const day=86400000;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const uniqueIds=ids=>Array.isArray(ids)&&ids.every(x=>typeof x==='string'&&x.length>0)&&new Set(ids).size===ids.length;
const rate=(n,d)=>d?Math.round(n*1000/d)/10:null;
function check(ok,label){if(!ok)throw Error(label)}
function budget(b){check(b&&[b.goal,b.processed,b.left].every(count)&&b.left===Math.max(0,b.goal-b.processed),'budget mismatch')}
function target(b){budget(b);check([b.available,b.due,b.target].every(count)&&b.due<=b.available&&b.target<=Math.min(b.left,b.available,100),'candidate bounds')}
function schedule(x){
 check(date(x.date),'schedule date');target(x.word);
 check(Array.isArray(x.specialties)&&x.specialties.length===2&&new Set(x.specialties.map(r=>r.kind)).size===2,'specialty groups');
 for(const r of x.specialties){target(r);check(['sense','collocation'].includes(r.kind)&&uniqueIds(r.ids)&&r.ids.length===r.target,'specialty targets')}
}
function retention(x){
 check(x.windowDays===7&&Array.isArray(x.rows)&&x.rows.map(r=>r.days).join(',')==='7,14,30','retention windows');
 for(const r of x.rows){
  check([r.cohort,r.eligible,r.tested,r.correct,r.awaiting,r.unobserved,r.notDue,r.missed].every(count),'retention counts');
  check(r.cohort===r.eligible+r.notDue&&r.eligible===r.tested+r.awaiting+r.unobserved&&r.tested===r.correct+r.missed,'retention partition');
  check(r.rate===rate(r.correct,r.tested)&&r.coverage===rate(r.tested,r.eligible),'retention rates');
 }
}
function trend(x){
 check(Array.isArray(x.rows)&&x.rows.length===365&&date(x.through)&&x.rows.at(-1).date===x.through,'trend range');
 for(const [i,r] of x.rows.entries()){
  check(date(r.date)&&(!i||Date.parse(r.date)-Date.parse(x.rows[i-1].date)===day),'trend dates');
  check([r.processed,r.promoted,r.reviewed,r.correct].every(count)&&r.promoted<=r.processed&&r.correct<=r.reviewed,'trend counts');
 }
 check(Array.isArray(x.periods)&&x.periods.map(p=>p.days).join(',')==='7,30,90,365','trend periods');
 for(const p of x.periods){
  const rows=x.rows.slice(-p.days);
  for(const key of ['processed','promoted','reviewed','correct'])check(p[key]===rows.reduce((n,r)=>n+r[key],0),'trend aggregate');
  check(p.start===rows[0].date&&p.end===x.through&&p.recallRate===rate(p.correct,p.reviewed),'trend summary');
 }
}
function plan(x){
 check(x.revision===null||(count(x.revision)&&x.revision>0),'plan revision');
 const s=x.store;check(s?.version===2&&Array.isArray(s.history)&&s.history.length<=30,'plan store');
 function snapshot(p){
  check(p?.version===1&&[5,10,20,30].includes(p.total)&&[0,5,10,20,30].includes(p.sprintMinutes)&&p.sprintMinutes<=p.total,'plan duration');
  check(uniqueIds(p.ids)&&p.ids.length<=10&&count(p.reinforcement)&&p.reinforcement<=p.ids.length&&count(p.sprintTarget)&&p.sprintTarget<=100,'plan targets');
  check(Number.isFinite(Date.parse(p.since))&&Number.isFinite(p.secondsPerWord)&&p.secondsPerWord>=10&&p.ids.length*p.secondsPerWord<=(p.total-p.sprintMinutes)*60,'plan time');
 }
 if(s.current!==null)snapshot(s.current);
 let boundary=s.current?.since;
 for(const row of s.history){snapshot(row.plan);check(Number.isFinite(Date.parse(row.until))&&row.until>row.plan.since&&(!boundary||row.until<=boundary),'plan history bounds');boundary=row.plan.since}
}
function archive(x){
 check(date(x.today)&&[x.total,x.matched,x.limit].every(count)&&x.matched<=x.total&&x.limit>0&&Array.isArray(x.items)&&x.items.length===Math.min(x.limit,x.matched),'archive page');
 check(uniqueIds(x.items.map(r=>r.id))&&x.items.every(r=>date(r.date)&&count(x.overlapCounts?.[r.id])&&Array.isArray(r.executionDays)),'archive records');
 check(x.nextCursor===(x.matched>x.limit?x.items.at(-1).id:null),'archive cursor');
}
function daily(x){
 check(date(x.today)&&count(x.active)&&count(x.ready)&&Array.isArray(x.items)&&x.items.length<=Math.min(3,x.active),'daily observations');
 check(uniqueIds(x.items.map(r=>r.id))&&x.items.every(r=>date(r.date)&&r.date<=x.today&&count(r.observedDays)&&r.observedDays<=7&&typeof r.canReport==='boolean'&&[null,'done','partial','skipped'].includes(r.todayStatus)),'daily feedback');
}
export const checks=[
 ['每日学习安排','/api/vocabulary/breadth/schedule',schedule],
 ['延迟回忆','/api/vocabulary/reading/breadth-retention',retention],
 ['成长趋势','/api/vocabulary/reading/learning-trend',trend],
 ['联合计划','/api/vocabulary/reading/joint-plan',plan],
 ['策略档案','/api/vocabulary/reading/strategy-observations',archive],
 ['每日策略反馈','/api/vocabulary/reading/strategy-observations/daily',daily],
 ['词块识别队列','/api/practice/collocation-reviews?recognition=1&limit=10',recognitionQueue],
 ['词块识别历史','/api/practice/collocation-recognition',recognitionHistory]
];
export function localOrigin(value){
 const url=new URL(value);
 if(!['http:','https:'].includes(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('只允许本机或本地隧道的 HTTP(S) origin');
 return url;
}
export async function verifyLearning(value,{fetcher=fetch,clock=()=>performance.now()}={}){
 const base=localOrigin(value),results=[];
 for(const [name,path,validate] of checks){
  const start=clock();let failure=null;
  try{
   const res=await fetcher(new URL(path,base),{method:'GET',headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(40000)});
   if(!res.ok)failure='HTTP '+res.status;
   else if(!res.headers.get('content-type')?.includes('application/json'))failure='响应不是 JSON';
   else{const data=await res.json();try{validate(data)}catch{failure='业务数据一致性检查失败'}}
  }catch{failure='连接或响应解析失败'}
  results.push({name,ok:failure===null,ms:Math.max(0,Math.round(clock()-start)),failure});
 }
 return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const results=await verifyLearning(process.env.LINGOLIFE_WEB_URL||'http://127.0.0.1:5173');
  for(const r of results)console.log((r.ok?'PASS ':'FAIL ')+r.name+' · '+r.ms+' ms'+(r.failure?' · '+r.failure:''));
  console.log('只读 HTTP 验收；耗时为单次请求观测，浏览器与写入流程需单独验收。');
  if(results.some(r=>!r.ok))process.exitCode=1;
 }catch{console.error('无效本地服务地址。');process.exitCode=1}
}
