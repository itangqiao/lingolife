export type AssessmentPassage={id:string;body:string};
export function seenAssessmentBodies(passages:readonly AssessmentPassage[],startedIds:readonly string[]){
 const started=new Set(startedIds);return new Set(passages.filter(p=>started.has(p.id)).map(p=>p.body.trim()));
}
export function assessmentAvailable(p:AssessmentPassage,seen:ReadonlySet<string>){return !seen.has(p.body.trim())}
export function assessmentSkillGroups(items:readonly {focus:string;ok:boolean}[]){
 const groups=[{key:'gist',focus:['main-idea','thesis','purpose']},{key:'locate',focus:['detail','sequence','evidence']},{key:'reason',focus:['inference','cause','concession','counterargument','implication']}];
 return [...groups,{key:'other',focus:[...new Set(items.map(i=>i.focus).filter(f=>!groups.some(g=>g.focus.includes(f))))]}].map(g=>{const rows=items.filter(i=>g.focus.includes(i.focus));return {key:g.key,correct:rows.filter(i=>i.ok).length,total:rows.length}});
}
