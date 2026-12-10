export type QueueEntry={key:string;fingerprint:string;state:'pending'|'requested'|'generated'|'linked';path?:string;requestId?:string};
export function queueFingerprint(value:string){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i)}return value.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16)}
export function readImageQueue(raw:string|null):QueueEntry[]{
 try{const data=JSON.parse(raw??'[]');if(!Array.isArray(data))return [];return data.filter((x:QueueEntry)=>x&&typeof x.key==='string'&&x.key.length<=400&&typeof x.fingerprint==='string'&&x.fingerprint.length<=80&&['pending','requested','generated','linked'].includes(x.state)&&(!x.requestId||typeof x.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(x.requestId))&&(!x.path||typeof x.path==='string'&&/^\/media\/story\/generated\/[a-f0-9-]+\.png$/.test(x.path))).slice(0,200)}catch{return []}
}
export function updateImageQueue(entries:QueueEntry[],entry:QueueEntry){return [entry,...entries.filter(x=>x.key!==entry.key||x.fingerprint!==entry.fingerprint)].slice(0,200)}
