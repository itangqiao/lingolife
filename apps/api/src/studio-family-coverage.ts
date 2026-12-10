import type {PrismaClient} from '@prisma/client';
import {normalizeStoryTerm} from './story-forms';
import {prepareFamilyCoverage,type FamilyGroup} from './studio-family-coverage-rules';
type BankWord={text:string;lexeme:{normalized:string;text:string;forms:string[]}|null};
const familyCap=500,lexemeCap=500,memberCap=50;
export async function readFamilyCoverageGroups(db:PrismaClient,words:readonly BankWord[]){
 const keys=[...new Set(words.map(w=>normalizeStoryTerm(w.text)).filter(Boolean))];
 const ids=new Set<string>();
 for(let i=0;i<keys.length;i+=1000){
  const chunk=keys.slice(i,i+1000);
  const rows=await db.wordFamily.findMany({where:{OR:[{normalized:{in:chunk}},{members:{some:{normalized:{in:chunk}}}}]},orderBy:{id:'asc'},take:familyCap+1,select:{id:true}});
  for(const row of rows)ids.add(row.id);
 }
 const selected=[...ids].sort().slice(0,familyCap);
 const families=selected.length?await db.wordFamily.findMany({where:{id:{in:selected}},orderBy:{id:'asc'},select:{id:true,root:true,label:true,source:true,members:{orderBy:[{normalized:'asc'},{id:'asc'}],take:memberCap+1,select:{text:true,part:true,source:true}}}}):[];
 const groups:FamilyGroup[]=families.map(f=>{
  const members=f.members.slice(0,memberCap);
  if(!members.some(m=>normalizeStoryTerm(m.text)===normalizeStoryTerm(f.root)))members.push({text:f.root,part:'',source:f.source});
  return {id:'family:'+f.id,kind:'family',label:f.label,root:f.root,source:f.source,members,limited:f.members.length>memberCap};
 });
 const lexemes=new Map<string,NonNullable<BankWord['lexeme']>>();
 for(const word of words)if(word.lexeme?.forms.some(f=>normalizeStoryTerm(f)&&normalizeStoryTerm(f)!==normalizeStoryTerm(word.lexeme!.text)))lexemes.set(word.lexeme.normalized,word.lexeme);
 const stored=[...lexemes.values()].sort((a,b)=>a.normalized.localeCompare(b.normalized)).slice(0,lexemeCap);
 for(const l of stored){
  const forms=[...new Map([l.text,...l.forms].filter(f=>normalizeStoryTerm(f)).map(f=>[normalizeStoryTerm(f),f])).values()];
  groups.push({id:'forms:'+l.normalized,kind:'forms',label:l.text,root:l.text,source:'Lexeme.forms',members:forms.slice(0,memberCap).map(text=>({text,part:'',source:'Lexeme.forms'})),limited:forms.length>memberCap});
 }
 return {prepared:prepareFamilyCoverage(words,groups),limited:ids.size>familyCap||lexemes.size>lexemeCap||groups.some(g=>g.limited)};
}
