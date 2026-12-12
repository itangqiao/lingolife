export type BatchJob={key:string;fingerprint:string;prompt:string;references:string[]};
export function planImageBatch<T extends BatchJob>(jobs:readonly T[],cap:number,remaining:number):T[]{
 if(!Number.isSafeInteger(cap)||cap<1||cap>5||!Number.isSafeInteger(remaining)||remaining<0)return [];
 const seen=new Set<string>();
 return jobs.filter(j=>{const id=j.key+':'+j.fingerprint;if(seen.has(id)||!j.prompt.trim()||j.prompt.length>4000||j.references.length>3)return false;seen.add(id);return true}).slice(0,Math.min(cap,remaining));
}
export async function runImageBatch<T>(jobs:readonly T[],shouldStop:()=>boolean,execute:(job:T)=>Promise<void>){
 let completed=0;
 for(const job of jobs){if(shouldStop())break;await execute(job);completed++}
 return completed;
}
