type FrequencySource={id:string;unit:string;_count:{entries:number}};
export function readFrequencyTarget(query:Record<string,unknown>,sources:readonly FrequencySource[]){
 if(typeof query.snapshot!=='string'||typeof query.band!=='string'||!/^([1-9]|10)$/.test(query.band))return null;
 const source=sources.find(s=>s.id===query.snapshot&&s.unit==='lemma');
 const band=Number(query.band);
 if(!source||band>Math.min(10,Math.ceil(source._count.entries/1000)))return null;
 return {snapshotId:source.id,band};
}
