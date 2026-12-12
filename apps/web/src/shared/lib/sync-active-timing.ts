import {readTiming} from '../../features/breadth/breadth-timing';
import {readReviewTiming} from './review-timing';
type Sample={kind:'review'|'breadth';id:string;wordId:string;milliseconds:number};
export type SyncResult={saved:number;existing:number;unmatched:number;conflicting:number};
export async function syncActiveTiming(samples:readonly Sample[]):Promise<SyncResult>{
 const r=await fetch('/api/vocabulary/active-timing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(samples)});
 if(!r.ok)throw Error('服务器计时同步失败');
 return await r.json() as SyncResult;
}
export async function syncLocalActiveTiming(storage:Storage){
 const rows:Sample[]=[...readReviewTiming(storage).map(s=>({...s,kind:'review' as const})),...readTiming(storage).map(s=>({...s,kind:'breadth' as const}))];
 const valid=[...new Map(rows.filter(s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.id)&&s.wordId.trim()&&s.wordId.length<=200).map(s=>[s.kind+':'+s.id,s])).values()];
 const total:SyncResult={saved:0,existing:0,unmatched:0,conflicting:0};
 for(let i=0;i<valid.length;i+=100){const result=await syncActiveTiming(valid.slice(i,i+100));total.saved+=result.saved;total.existing+=result.existing;total.unmatched+=result.unmatched;total.conflicting+=result.conflicting}
 return total;
}
