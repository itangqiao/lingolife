export type RecognitionInput={version:1;id:string;startedAt:string;finishedAt:string;items:{id:string;version:number;known:boolean}[]};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validId=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=100&&v===v.trim()&&!/[\u0000-\u001f\u007f]/u.test(v);
const validTime=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function parseRecognitionRound(raw:unknown):RecognitionInput|null{
 if(!object(raw)||raw.version!==1||typeof raw.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw.id)||!validTime(raw.startedAt)||!validTime(raw.finishedAt)||raw.finishedAt<raw.startedAt||!Array.isArray(raw.items)||!raw.items.length||raw.items.length>10)return null;
 const seen=new Set<string>(),items:RecognitionInput['items']=[];
 for(const row of raw.items){
  if(!object(row)||!validId(row.id)||typeof row.version!=='number'||!Number.isInteger(row.version)||row.version<0||row.version>2147483647||typeof row.known!=='boolean'||seen.has(row.id))return null;
  seen.add(row.id);items.push({id:row.id,version:row.version,known:row.known});
 }
 return {version:1,id:raw.id.toLowerCase(),startedAt:raw.startedAt,finishedAt:raw.finishedAt,items};
}
