import {ref} from 'vue';
import {chatRequestId} from '../../../immersion/model/chat-compose.ts';
import {restoreDraftAnswers} from '../../../reading/model/reading-lab-draft.ts';
import {queueFingerprint} from '../../model/studio-image-queue.ts';
import {parseReadingAttempt,type ReadingAttemptInput} from '../../reading/model/studio-reading-attempt-rules.ts';

type Stats=Pick<ReadingAttemptInput,'activeSeconds'|'lookupClicks'>;
type Attempt={id:string;answers:number[]}&Partial<Stats>;
type Material={id:string;questions:readonly {options:readonly string[]}[]}&(
 |{kind:'exercise';version:number}
 |{kind:'reading';candidate:unknown}
);
export function practiceKey(m:Material){
 // Reading documents have no revision number; fingerprint the normalized published snapshot.
 const revision=m.kind==='exercise'?String(m.version):queueFingerprint(JSON.stringify(m.candidate));
 return 'lingolife.practice.v1:'+m.kind+':'+encodeURIComponent(m.id)+':'+revision;
}
export function decodePractice(raw:string,m:Material){
 const d=JSON.parse(raw);
 if(!d||d.key!==practiceKey(m)||!d.answers||typeof d.answers!=='object'||Array.isArray(d.answers)||typeof d.locked!=='boolean')throw Error();
 const restored=restoreDraftAnswers({answers:d.answers},m.questions.map((q,i)=>({id:String(i),options:q.options})));
 const count=Object.keys(restored).length;
 if(!count||count!==Object.keys(d.answers).length)throw Error();
 const values=m.questions.map((_,i)=>restored[i]);
 const stats:Stats|null=m.kind==='reading'?parseReadingAttempt({id:d.id,answers:values.map(a=>a??0),activeSeconds:d.activeSeconds,lookupClicks:d.lookupClicks}):null;
 if(typeof d.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(d.id)||d.locked&&count!==values.length)throw Error();
 return {answers:restored,id:d.id as string,locked:d.locked as boolean,stats:stats?{activeSeconds:stats.activeSeconds,lookupClicks:stats.lookupClicks}:null};
}
export function usePracticeDraft(store:()=>Storage=()=>localStorage){
 const answers=ref<Record<number,number>>({}),pending=ref<Attempt|null>(null),note=ref(''),saved=ref(false);
 let questionCount=0,key='',raw:string|null=null,id='',stats:Stats|null=null,conflict=false,readable=false;
 function reset(){
  answers.value={};pending.value=null;note.value='';saved.value=false;
  id='';stats=null;conflict=false;raw=null;
 }
 function payload():Attempt{return {id,answers:Object.values(answers.value),...stats}}
 function restore(material:Material){
  reset();questionCount=material.questions.length;key=practiceKey(material);readable=false;
  try{raw=store().getItem(key);readable=true}
  catch{note.value='无法读取本机草稿，本轮只保留在当前页面。';return}
  if(raw===null)return;
  try{
   const draft=decodePractice(raw,material);
   id=draft.id;stats=draft.stats;answers.value=draft.answers;
   if(draft.locked)pending.value=payload();
   saved.value=true;note.value=draft.locked?'已恢复待重试答案，请手动重试保存。':'已恢复本机答案，可继续作答。';
   return stats?{...stats}:undefined;
  }catch{note.value='本机草稿无效，已忽略。重新作答将替换它。'}
 }
 function write(next:string|null){
  saved.value=false;
  try{
   if(!readable)throw Error();
   const storage=store();
   if(storage.getItem(key)!==raw){
    conflict=true;note.value='另一页面已更改此练习，请重新打开后继续。本页不会覆盖或提交。';return;
   }
   if(next===null)storage.removeItem(key);else storage.setItem(key,next);
   raw=next;saved.value=next!==null;note.value=next?'已暂存到本机，重新打开同一版本可续答。':'';
  }catch{note.value=next?'本机暂存失败，请勿关闭页面。':'成绩已保存，但本机草稿清理失败。'}
 }
 function checkpoint(){write(JSON.stringify({key,id,answers:answers.value,locked:!!pending.value,...stats}))}
 function choose(index:number,value:number,readStats?:()=>Stats){
  if(pending.value||conflict)return;
  if(!id){id=chatRequestId();stats=readStats?.()??null}
  answers.value[index]=value;checkpoint();
 }
 function prepare(){
  if(!id||conflict||Object.keys(answers.value).length!==questionCount)return null;
  const wasLocked=!!pending.value;
  pending.value??=payload();checkpoint();
  if(conflict||(!saved.value&&!window.confirm('无法暂存重试信息。仍要提交吗？如提交失败，请留在本页重试。'))){
   if(!wasLocked)pending.value=null;
   return null;
  }
  return pending.value;
 }
 function finish(){pending.value=null;write(null)}
 function discard(){
  if(pending.value||conflict)return false;
  if(raw!==null){write(null);if(raw!==null)return false}
  reset();return true;
 }
 return {answers,pending,note,saved,restore,choose,prepare,finish,reset,discard};
}
