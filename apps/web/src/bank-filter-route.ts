import { posFacets, qualityFields, type Mastery, type PosFacet, type QualityFilter } from './bank-overview.ts';

export type BankFilters = {
  scope:string;
  mastery:Mastery|'all';
  search:string;
  part:string;
  missing:boolean;
  pos:PosFacet|'all';
  quality:QualityFilter;
  page:number;
};
const scalar=(v:unknown)=>typeof v==='string'?v:'';
function allowed<T extends string>(value:unknown,values:readonly T[],fallback:T):T{
  return typeof value==='string'&&values.includes(value as T)?value as T:fallback;
}
export const bankFilterKeys=['scope','mastery','q','part','missing','pos','quality','page'] as const;
export function readBankFilters(query:Record<string,unknown>):BankFilters{
  const scope=scalar(query.scope);
  const page=scalar(query.page);
  return {
    scope:scope==='exam:考研'||scope==='exam:雅思'||(/^bank:[^\s]{1,200}$/u).test(scope)?scope:'all',
    mastery:allowed(query.mastery,['all','NEW','PASSIVE','LEARNING','ACTIVE'] as const,'all'),
    search:scalar(query.q),
    part:scalar(query.part),
    missing:query.missing==='1',
    pos:allowed(query.pos,['all',...posFacets.map(p=>p.id)] as const,'all'),
    quality:allowed(query.quality,['all','incomplete','complete',...qualityFields] as const,'all'),
    page:/^[1-9]\d{0,8}$/.test(page)?Number(page):1,
  };
}
export function bankFilterQuery(filters:BankFilters):Record<string,string|undefined>{
  return {
    scope:filters.scope==='all'?undefined:filters.scope,
    mastery:filters.mastery==='all'?undefined:filters.mastery,
    q:filters.search||undefined,
    part:filters.part||undefined,
    missing:filters.missing?'1':undefined,
    pos:filters.pos==='all'?undefined:filters.pos,
    quality:filters.quality==='all'?undefined:filters.quality,
    page:filters.page>1?String(filters.page):undefined,
  };
}
