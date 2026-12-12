export type RecognitionResult={id:string;known:boolean};
// Local session feedback is deliberately independent of saved FSRS recall scores.
export function recognitionFeedback(results:readonly RecognitionResult[],index:number,id:string,known:boolean):RecognitionResult[]|null{
 if(index!==results.length||!id||results.some(row=>row.id===id))return null;
 return [...results,{id,known}];
}
export function recognitionProgress(results:readonly RecognitionResult[],total:number){
 const known=results.filter(row=>row.known).length;
 return {completed:results.length,known,unfamiliar:results.length-known,remaining:Math.max(0,total-results.length)};
}
