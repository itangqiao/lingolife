export type DiscoveryTerm={text:string;meaning:string;part:string;example:string;count:number;source:'listed'|'body';lemma:string|null};
export type DiscoveryMatch={text:string;meaning:string;part:string;mastery:string;inBank:boolean;senses:{meaning:string;part:string;archived:boolean}[]};
export type DiscoveryRow=DiscoveryTerm&{key:string;canonical:string;status:'new-head'|'outside-bank'|'possible-sense'|'existing'|'known-form';frequencyRank:number|null;levels:string[]};
export const normalizeHead=(s:string)=>s.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
const normalizeMeaning=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ');
export function classifyDiscovery(term:DiscoveryTerm,exact:DiscoveryMatch|undefined,lemma:DiscoveryMatch|undefined,frequencyRank:number|null,levels:string[]):DiscoveryRow{
 const duplicate=!!exact&&!!term.meaning.trim()&&[exact.meaning,...exact.senses.map(s=>s.meaning)].some(m=>normalizeMeaning(m)===normalizeMeaning(term.meaning));
 const status=!exact?(lemma?'known-form':'new-head'):!exact.inBank?'outside-bank':duplicate||!term.meaning.trim()?'existing':'possible-sense';
 return {...term,key:normalizeHead(term.text),canonical:exact?.text??term.text,status,frequencyRank,levels:[...new Set(levels)]};
}
export function discoverySelection(rows:readonly DiscoveryRow[],selected:readonly string[]){
 const ids=new Set(selected);if(!ids.size||ids.size!==selected.length||ids.size>40)throw Error('请选择1–40项候选');
 const chosen=rows.filter(r=>ids.has(r.key));if(chosen.length!==ids.size)throw Error('候选已变化，请重新扫描');
 if(chosen.some(r=>r.status==='known-form'||r.status==='existing'||!r.part.trim()||!r.meaning.trim()||r.canonical.length>200||r.part.length>100||r.meaning.length>2000||r.example.length>4000||[r.canonical,r.part,r.meaning,r.example].some(v=>/[\t\r\n]/u.test(v))))throw Error('请核对词形、词性、具体释义及单行例句；已有词形或重复释义须单独审核');
 return {heads:chosen.filter(r=>r.status==='new-head'||r.status==='outside-bank').map(r=>({text:r.canonical})),tsv:chosen.map(r=>[r.canonical,r.part.trim(),r.meaning.trim(),r.example.trim()].join('\t')).join('\n'),count:chosen.length};
}
