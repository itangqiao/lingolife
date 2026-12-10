export function parseStrategyObservation(raw:unknown,now:Date){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const v=raw as {date?:unknown;label?:unknown};
 if(typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||typeof v.label!=='string'||!v.label.trim()||v.label.length>80||/[\u0000-\u001f\u007f]/.test(v.label))return null;
 const at=Date.parse(v.date+'T00:00:00Z');
 if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==v.date)return null;
 const today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
 const first=new Date(Date.parse(today+'T00:00:00Z')-358*86400000).toISOString().slice(0,10);
 if(v.date<first||v.date>today)return null;
 return {date:v.date,label:v.label.trim()};
}
