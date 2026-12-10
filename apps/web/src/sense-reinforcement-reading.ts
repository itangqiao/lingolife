import {senseReadingSelection} from './sense-batch.ts';
type RecognitionItem={text:string;latestReinforce:number};
// Keep the report's priority order and reuse the existing exact-word target constraints.
export function senseReinforcementReading(items:readonly RecognitionItem[]){
 const terms=senseReadingSelection(items.filter(item=>Number.isSafeInteger(item.latestReinforce)&&item.latestReinforce>0).map(item=>({kind:'sense',text:item.text,action:'later'})));
 return {terms,location:terms.length?{name:'reading-lab',query:{targets:terms.join(', '),unopened:'1'}}:null};
}
