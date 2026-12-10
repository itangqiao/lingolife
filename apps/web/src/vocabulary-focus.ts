export const masteryLevels=['NEW','PASSIVE','LEARNING','ACTIVE'] as const;
export type FocusMastery=typeof masteryLevels[number];
export function masteryDistribution(words:readonly {mastery:string}[]){
 const counts={NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0};
 for(const word of words)if(Object.hasOwn(counts,word.mastery))counts[word.mastery as FocusMastery]++;
 return counts;
}
export function focusQueue(words:readonly {id:string}[]){
 return [...new Set(words.map(w=>w.id))].slice(0,100);
}
type FocusKeyInput={key:string;repeat:boolean;modified:boolean;composing:boolean;blocked:boolean;visible:boolean;audio:boolean;canRecognize:boolean;busy:boolean};
export type FocusAction='previous'|'next'|'reveal'|'audio'|'recognize'|'close';
export function focusShortcut(input:FocusKeyInput):FocusAction|null{
 if(input.repeat||input.modified||input.composing||input.blocked||input.busy)return null;
 switch(input.key){
  case 'ArrowLeft':return 'previous';
  case 'ArrowRight':case '2':return 'next';
  case '1':return input.visible&&input.canRecognize?'recognize':null;
  case '3':return input.visible?null:'reveal';
  case '4':return input.audio?'audio':null;
  case 'Escape':return 'close';
  default:return null;
 }
}
