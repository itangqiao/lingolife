export type ReaderPreferences={font:'normal'|'large';highlight:boolean;tools:boolean};
export type ReaderPosition={revisionId:string;anchor:string};
type ReaderStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const defaultReaderPreferences:ReaderPreferences={font:'normal',highlight:true,tools:true};
const preferencesKey='lingolife-story-reader-preferences-v1';
const positionKey=(level:string,chapterId:string)=>'lingolife-story-reader-position-v1:'+encodeURIComponent(level)+':'+encodeURIComponent(chapterId);
function parse(storage:ReaderStorage|null,key:string):unknown{
 try{const raw=storage?.getItem(key);return raw?JSON.parse(raw):null}catch{return null}
}
function object(value:unknown):Record<string,unknown>|null{return value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null}
export function readReaderPreferences(storage:ReaderStorage|null):ReaderPreferences{
 const data=object(parse(storage,preferencesKey));
 return {font:data?.font==='large'?'large':'normal',highlight:typeof data?.highlight==='boolean'?data.highlight:true,tools:typeof data?.tools==='boolean'?data.tools:true};
}
export function writeReaderPreferences(storage:ReaderStorage|null,prefs:ReaderPreferences){
 try{storage?.setItem(preferencesKey,JSON.stringify(prefs))}catch{/* Storage may be unavailable. */}
}
function validAnchor(anchor:unknown):anchor is string{return typeof anchor==='string'&&(anchor==='story-text'||/^reader-p-\d+-\d+$/.test(anchor))}
export function readChapterBookmark(storage:ReaderStorage|null,level:string,chapterId:string):ReaderPosition|null{
 const data=object(parse(storage,positionKey(level,chapterId)));
 return typeof data?.revisionId==='string'&&data.revisionId.trim()&&validAnchor(data.anchor)
  ?{revisionId:data.revisionId,anchor:data.anchor}:null;
}
export function readReaderPosition(storage:ReaderStorage|null,level:string,chapterId:string,revisionId:string):ReaderPosition|null{
 const stored=readChapterBookmark(storage,level,chapterId);
 return stored?.revisionId===revisionId?stored:null;
}
export function writeReaderPosition(storage:ReaderStorage|null,level:string,chapterId:string,position:ReaderPosition){
 if(!validAnchor(position.anchor))return;
 try{storage?.setItem(positionKey(level,chapterId),JSON.stringify(position))}catch{/* Storage may be unavailable. */}
}
export function clearReaderPosition(storage:ReaderStorage|null,level:string,chapterId:string){
 try{storage?.removeItem(positionKey(level,chapterId))}catch{/* Storage may be unavailable. */}
}
