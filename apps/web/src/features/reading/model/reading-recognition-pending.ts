// Each target has one recognition control; concurrent saves must settle independently.
export function updatePendingRecognition(current:ReadonlySet<string>,term:string,pending:boolean){
 const next=new Set(current);
 if(pending)next.add(term);else next.delete(term);
 return next;
}
