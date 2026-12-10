const count=n=>Number.isSafeInteger(n)&&n>=0;
const text=x=>typeof x==='string'&&x.trim().length>0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const ids=items=>Array.isArray(items)&&items.every(r=>r&&text(r.id))&&new Set(items.map(r=>r.id)).size===items.length;
const check=(ok,label)=>{if(!ok)throw Error(label)};
export function recognitionQueue(x){
 check(x&&[x.due,x.newCount,x.upcoming,x.missingExample].every(count),'recognition counts');
 check(x.upcoming===0?x.nextDueAt===null:iso(x.nextDueAt),'recognition due date');
 const r=x.recognition;
 check(r&&[r.ready,r.reinforce,r.cooling].every(count)&&typeof r.historyLimited==='boolean'&&r.ready+r.cooling===x.due+x.newCount&&r.reinforce<=r.ready,'recognition partition');
 check(ids(x.items)&&x.items.length===Math.min(10,r.ready),'recognition queue size');
 check(x.items.every(i=>text(i.text)&&text(i.meaning)&&typeof i.part==='string'&&typeof i.example==='string'&&count(i.version)&&count(i.reviewVersion)&&(i.reviewDueAt===null||iso(i.reviewDueAt))),'recognition card');
}
export function recognitionHistory(x){
 check(ids(x)&&x.length<=10,'recognition history size');
 for(const [index,row] of x.entries()){
  check(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row.id)&&iso(row.startedAt)&&iso(row.finishedAt)&&iso(row.savedAt)&&row.startedAt<=row.finishedAt,'recognition round');
  if(index)check(row.savedAt<=x[index-1].savedAt,'recognition history order');
  check(ids(row.items)&&row.items.length>=1&&row.items.length<=10,'recognition round items');
  check(row.items.every(i=>count(i.version)&&typeof i.known==='boolean'&&text(i.phrase)&&text(i.meaning)&&typeof i.example==='string'&&text(i.senseFingerprint)&&text(i.collocationFingerprint)),'recognition snapshot');
 }
}
