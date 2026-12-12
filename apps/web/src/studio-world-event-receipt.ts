import {ref,type Ref} from 'vue';

// A successful POST is final even if the following GET fails. The retry
// only receives read callbacks: it cannot replay a draft, publish or restore.
export function useWorldEventReceipt(loadDetail:(id:string)=>Promise<void>,loadIndex:()=>Promise<void>,notice:Ref<string>,error:Ref<string>){
 const receipt=ref<{id:string;message:string}|null>(null);
 async function syncReceipt(){
  const saved=receipt.value;
  if(!saved)return;
  notice.value=saved.message;
  error.value='';
  try{
   await loadDetail(saved.id);
   await loadIndex();
   receipt.value=null;
  }catch(e){
   error.value='写入已完成，但详情或目录刷新失败。请重试刷新，无需重复提交。'+(e instanceof Error?e.message:'');
  }
 }
 function committed(id:string,message:string){
  receipt.value={id,message};
  return syncReceipt();
 }
 return {receipt,committed,syncReceipt};
}
