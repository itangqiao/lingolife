export type TargetHit={term:string;count:number};
const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
export function parseReadingTargets(raw:unknown):string[]{
 if(raw===undefined||raw===null||raw==='')return [];
 if(typeof raw!=='string'||raw.length>500)throw Error('目标词输入过长');
 const terms=[...new Set(raw.split(/[\n,;，；]+/u).map(clean).filter(Boolean))];
 if(terms.length>8||terms.some(t=>t.length>100||!/^[a-z]+(?:[-'][a-z]+)*(?: [a-z]+(?:[-'][a-z]+)*){0,7}$/.test(t)))throw Error('请输入最多8个英文单词或短语，用逗号或换行分隔');
 return terms;
}
export function targetHits(paragraphs:readonly string[],terms:readonly string[]):TargetHit[]{
 const normalized=paragraphs.map(clean);
 return terms.flatMap(term=>{
  const escaped=term.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
  const pattern=new RegExp("(?<![\\p{L}\\p{N}_'-])"+escaped+"(?![\\p{L}\\p{N}_'-])",'gu');
  let count=0;for(const p of normalized)for(const _ of p.matchAll(pattern))count++;
  return count?[{term,count}]:[];
 });
}
