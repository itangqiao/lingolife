import type {CoverageWord,WordCoverage} from '../catalog/model/studio-library-coverage-rules';
export type FamilyMember={text:string;part:string;source:string};
export type FamilyGroup={id:string;kind:'family'|'forms';label:string;root:string;source:string;members:FamilyMember[];limited:boolean};
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim().replace(/\s+/gu,' ');
const probeId=(s:string)=>'family-form:'+key(s);
export function limitFamilyMembers(members:readonly FamilyMember[],root:FamilyMember,matched:FamilyMember|undefined,cap:number){
 if(!Number.isSafeInteger(cap)||cap<2)throw Error('Family member cap must be at least two');
 const all=new Map<string,FamilyMember>();
 for(const m of [...members,...(matched?[matched]:[]),root]){const k=key(m.text);if(k&&!all.has(k))all.set(k,m)}
 const keep=new Map<string,FamilyMember>();
 for(const m of [root,matched])if(m){const k=key(m.text),actual=all.get(k);if(actual)keep.set(k,actual)}
 for(const [k,m] of all){if(keep.size>=cap)break;if(!keep.has(k))keep.set(k,m)}
 return {members:[...keep.values()],limited:all.size>cap};
}
export function prepareFamilyCoverage(bank:readonly Pick<CoverageWord,'text'>[],groups:readonly FamilyGroup[]){
 const bankKeys=new Set(bank.map(w=>key(w.text))),probes=new Map<string,CoverageWord>();
 const related=groups.flatMap(g=>{
  const unique=new Map<string,FamilyMember>();
  for(const m of g.members){const k=key(m.text);if(k&&!unique.has(k))unique.set(k,m)}
  const members=[...unique.values()];
  if(members.length<2||!members.some(m=>bankKeys.has(key(m.text))))return [];
  for(const m of members){const id=probeId(m.text);if(!probes.has(id))probes.set(id,{id,text:m.text,meaning:'',mastery:'NEW'})}
  return [{...g,members}];
 });
 return {bankKeys,groups:related,probes:[...probes.values()]};
}
export function summarizeFamilyCoverage(prepared:ReturnType<typeof prepareFamilyCoverage>,metrics:ReadonlyMap<string,WordCoverage>){
 const groups=prepared.groups.map(g=>{
  const members=g.members.map(m=>{const v=metrics.get(probeId(m.text));return {...m,inBank:prepared.bankKeys.has(key(m.text)),matchable:v?.matchable===true,bodyAssets:v?.bodyAssets??0,listedAssets:v?.listedAssets??0}});
  const covered=members.filter(m=>m.bodyAssets>0).length,matchable=members.filter(m=>m.matchable).length,missing=members.filter(m=>m.matchable&&!m.bodyAssets).length;
  const bankMissing=members.filter(m=>m.inBank&&m.matchable&&!m.bodyAssets).length;
  return {...g,members,covered,matchable,missing,bankMissing,listed:members.filter(m=>m.listedAssets>0).length,complete:!g.limited&&matchable===members.length&&covered===members.length};
 });
 const summaries=(kind:FamilyGroup['kind'])=>{
  const rows=groups.filter(g=>g.kind===kind),forms=new Map<string,typeof rows[number]['members'][number]>();
  for(const g of rows)for(const m of g.members)forms.set(key(m.text),m);
  const values=[...forms.values()];
  return {groups:rows.length,coveredGroups:rows.filter(g=>g.covered>0).length,completeGroups:rows.filter(g=>g.complete).length,distinctForms:values.length,coveredForms:values.filter(m=>m.bodyAssets>0).length,listedForms:values.filter(m=>m.listedAssets>0).length,bankMissingForms:values.filter(m=>m.inBank&&m.matchable&&!m.bodyAssets).length,unsupportedForms:values.filter(m=>!m.matchable).length};
 };
 groups.sort((a,b)=>Number(b.covered>0&&b.bankMissing>0)-Number(a.covered>0&&a.bankMissing>0)||b.bankMissing-a.bankMissing||Number(b.covered>0&&b.missing>0)-Number(a.covered>0&&a.missing>0)||b.missing-a.missing||a.id.localeCompare(b.id));
 return {families:summaries('family'),forms:summaries('forms'),totalGroups:groups.length,groups:groups.slice(0,30)};
}
export type FamilyCoverageReport=ReturnType<typeof summarizeFamilyCoverage>;
