export type SpecialtyTarget={kind:'sense'|'collocation';target:number;due:number};
export type NextStepInput={blocked:boolean;statusError:boolean;wordTarget:number|null;specialties:readonly SpecialtyTarget[]|null;specialtyError:boolean};
export function nextLearningStep(input:NextStepInput){
 if(input.blocked)return {kind:'blocked' as const};
 if(input.statusError||input.wordTarget===null)return {kind:'retryWords' as const};
 if(input.wordTarget>0)return {kind:'words' as const,count:input.wordTarget};
 if(input.specialtyError)return {kind:'retrySpecialties' as const};
 if(input.specialties===null)return {kind:'loading' as const};
 const candidates=input.specialties.filter(s=>s.target>0).sort((a,b)=>Math.min(b.due,b.target)-Math.min(a.due,a.target)||Number(a.kind==='collocation')-Number(b.kind==='collocation'));
 const next=candidates[0];
 return next?{kind:'specialty' as const,specialty:next.kind,count:next.target,due:Math.min(next.due,next.target)}:{kind:'reading' as const};
}
