export type RadarCandidate={token:string;count:number;context:string;rank:number|null;known:boolean;ready:boolean;cooling:boolean;word:null|{id:string;mastery:string;meaning:string};reference:null|{translation:string}};
export type RadarDocument={documentId:string;name:string;digest:string;coverage:{tokens:number;exactKnown:number;mappedKnown:number};candidates:RadarCandidate[]};
export function aggregateReadingCandidates(input:readonly RadarDocument[]){
 const docs=[...new Map(input.map(doc=>[doc.digest,doc])).values()];
 const rows=new Map<string,{token:string;count:number;documentCount:number;rank:number|null;meaning:string;reference:string;ready:boolean;cooling:boolean;recorded:boolean;contexts:{id:string;name:string;context:string;count:number}[]}>();
 for(const doc of docs){
  const seen=new Set<string>();
  for(const item of doc.candidates){
   if(item.known||item.count<=0||seen.has(item.token))continue;
   seen.add(item.token);
   const row=rows.get(item.token)??{token:item.token,count:0,documentCount:0,rank:item.rank,meaning:'',reference:'',ready:false,cooling:false,recorded:false,contexts:[]};
   row.count+=item.count;row.documentCount++;
   if(item.rank!==null)row.rank=Math.min(row.rank??item.rank,item.rank);
   if(item.word?.meaning.trim())row.meaning=item.word.meaning;
   if(item.reference?.translation.trim())row.reference=item.reference.translation;
   row.recorded||=!!item.word;row.ready||=item.ready;row.cooling||=item.cooling;
   row.contexts.push({id:doc.documentId,name:doc.name,context:item.context,count:item.count});
   rows.set(item.token,row);
  }
 }
 const ranked=[...rows.values()].sort((a,b)=>b.documentCount-a.documentCount||b.count-a.count||(a.rank??Number.MAX_SAFE_INTEGER)-(b.rank??Number.MAX_SAFE_INTEGER)||a.token.localeCompare(b.token));
 const tokens=docs.reduce((n,d)=>n+d.coverage.tokens,0);
 const baseline=docs.reduce((n,d)=>n+d.coverage.exactKnown+d.coverage.mappedKnown,0);
 return {documents:docs.length,duplicates:input.length-docs.length,tokens,baseline,ranked};
}
export function combinedProjection(tokens:number,baseline:number,rows:readonly {token:string;count:number}[]){
 if(!tokens)return null;
 const hits=[...new Map(rows.map(row=>[row.token,row.count])).values()].reduce((n,count)=>n+count,0);
 return Math.round(Math.min(100,(baseline+hits)/tokens*100)*10)/10;
}

// Match the radar's token normalization without changing the stored spelling.
export function crossReadingImportWords(tokens:readonly string[],words:readonly {text:string}[]){
 const radarKey=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
 const matches=new Map<string,Set<string>>();
 for(const {text} of words){const key=radarKey(text);const forms=matches.get(key)??new Set<string>();forms.add(text);matches.set(key,forms)}
 const selected=tokens.map(token=>{
  const variants=[...(matches.get(radarKey(token))??[])];
  if(variants.includes(token))return token;
  if(variants.length>1)throw Error('「'+token+'」对应多个已有词条，请先在个人词库核对后重试。');
  return variants[0]??token;
 });
 return [...new Set(selected)].map(text=>({text}));
}
