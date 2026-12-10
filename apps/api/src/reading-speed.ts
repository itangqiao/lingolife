export function wholeReadingSeconds(s:{strategy:string;scanMillis?:readonly number[];readingSeconds:number|null}){
 return s.strategy==='scan'&&s.scanMillis?.length?null:typeof s.readingSeconds==='number'&&Number.isFinite(s.readingSeconds)&&s.readingSeconds>0?s.readingSeconds:null;
}
export function readingWpm(s:{strategy:string;scanMillis?:readonly number[];readingSeconds:number|null;tokenCount:number}){
 const seconds=wholeReadingSeconds(s);return seconds===null||!Number.isFinite(s.tokenCount)||s.tokenCount<=0?null:Math.round(s.tokenCount*600/seconds)/10;
}
