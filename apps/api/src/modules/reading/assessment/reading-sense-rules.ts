import {parseReadingTargets,targetHits} from '../reading-targets';
export type SenseRecognitionResult='recognized'|'reinforce';
export function readingSenseLocation(rawTerm:unknown,rawParagraph:unknown){
 if(typeof rawTerm!=='string'||(typeof rawParagraph!=='string'&&typeof rawParagraph!=='number'))return null;
 const paragraph=Number(rawParagraph);
 if(!Number.isSafeInteger(paragraph)||paragraph<1)return null;
 try{
  const terms=parseReadingTargets(rawTerm);
  if(terms.length!==1||terms[0].includes(' '))return null;
  return {term:terms[0],paragraph};
 }catch{return null}
}
export function readingSenseContext(paragraphs:readonly string[],term:string,paragraph:number){
 const context=paragraphs[paragraph-1];
 return context&&targetHits([context],[term]).length?context:null;
}
export function parseSenseRecognition(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>,location=readingSenseLocation(v.term,v.paragraph);
 if(!location||typeof v.paragraph!=='number'||typeof v.senseId!=='string'||!v.senseId.trim()||v.senseId.length>200||typeof v.senseFingerprint!=='string'||!v.senseFingerprint.trim()||v.senseFingerprint.length>200||(v.result!=='recognized'&&v.result!=='reinforce'))return null;
 return {...location,senseId:v.senseId,senseFingerprint:v.senseFingerprint,result:v.result as SenseRecognitionResult};
}
export function sameSenseRecognition(saved:{senseId:string;senseFingerprint:string;result:string},input:{senseId:string;senseFingerprint:string;result:SenseRecognitionResult}){
 return saved.senseId===input.senseId&&saved.senseFingerprint===input.senseFingerprint&&saved.result===input.result;
}
