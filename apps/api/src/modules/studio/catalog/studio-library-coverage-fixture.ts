// Deterministic synthetic corpus only; no learner data or network calls.
import type {CoverageWord,CoverageDocument,GeneratedCoverage} from './studio-library-coverage-rules';
export function coverageScaleFixture(){
 const word=(i:number)=>'zzcoverage'+i.toString(26).replace(/[0-9a-p]/g,c=>String.fromCharCode(97+parseInt(c,26)));
 const words:CoverageWord[]=Array.from({length:10000},(_,i)=>({id:'w'+i,text:word(i),meaning:'fixture',mastery:'NEW'}));
 const documents:CoverageDocument[]=[],tasks:(GeneratedCoverage&{id:string})[]=[];
 for(let i=0;i<320;i++){
  const terms=words.slice(i*30,i*30+30).map(w=>w.text),paragraphs=Array.from({length:8},()=>terms.join(' ')),assetId='asset'+String(i).padStart(4,'0');
  for(let j=0;j<(i===0?3:2);j++)documents.push({assetId,documentId:assetId+'-'+j,paragraphs,vocabulary:j===0?terms.map(text=>({text})):[]});
  const w=words[9600+i];
  tasks.push({id:'task'+String(i).padStart(4,'0'),targets:[{id:w.id,text:w.text}],coverage:{valid:true,rows:[{id:w.id,text:w.text,count:1,listed:true}]}});
 }
 return {words,documents,tasks};
}
