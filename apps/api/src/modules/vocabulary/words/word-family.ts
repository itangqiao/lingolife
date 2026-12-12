export const familyParts=['noun','verb','adjective','adverb'] as const;
export type FamilyMember={id:string;text:string;normalized:string;part:string;meaning:string;collocation:string;example:string;source:string};
export function familyHeadword(value:unknown){if(typeof value!=='string')return null;const text=value.trim();return /^[A-Za-z]+(?:-[A-Za-z]+)*$/.test(text)&&text.length<=100?text.toLowerCase():null}
export function familyBlank(example:string,word:string){
 if(!familyHeadword(word))return null;
 const pattern=new RegExp('(?<![A-Za-z\\-])'+word.replace(/-/g,'\\-')+'(?![A-Za-z\\-])','gi');
 const matches=[...example.matchAll(pattern)];
 if(matches.length!==1)return null;
 return example.replace(pattern,'____');
}
export function familyQuestion(member:FamilyMember,members:readonly FamilyMember[]){
 if(member.source!=='project-v1')return null;
 const prompt=familyBlank(member.example,member.text);
 const choices=members.filter(m=>m.source==='project-v1'&&m.id!==member.id&&m.normalized!==member.normalized).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,3);
 if(!prompt||choices.length<2)return null;
 const options=choices.map(m=>m.text),answer=[...member.id].reduce((n,c)=>n+c.charCodeAt(0),0)%(options.length+1);
 options.splice(answer,0,member.text);
 return {id:member.id,prompt,options,answer,part:member.part,meaning:member.meaning,example:member.example,collocation:member.collocation};
}
export function rankFamilyQuestions<T extends {id:string}>(items:readonly T[],recent:readonly {memberId:string;correct:boolean}[]){
 const latest=new Map<string,boolean>();for(const row of recent)if(!latest.has(row.memberId))latest.set(row.memberId,row.correct);
 const rank=(id:string)=>latest.get(id)===false?0:latest.has(id)?2:1;
 return [...items].sort((a,b)=>rank(a.id)-rank(b.id));
}
