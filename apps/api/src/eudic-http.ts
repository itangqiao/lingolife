import { explainUrl } from './eudic-explain';

export const EUDIC_RESPONSE_LIMIT=256*1024;
export const EUDIC_TIMEOUT_MS=8000;

/** The caller validates the term and authorization; only this fixed upstream is used. */
export function requestExplain(word:string,authorization:string,fetcher:typeof fetch=fetch){
 return fetcher(explainUrl(word),{
  method:'GET',redirect:'error',
  headers:{Authorization:authorization,Accept:'application/json','User-Agent':'LingoLife/0.1'},
  signal:AbortSignal.timeout(EUDIC_TIMEOUT_MS)
 });
}

/** Bound actual streamed bytes, including responses without Content-Length. */
export async function readBoundedJson(response:Response,limit=EUDIC_RESPONSE_LIMIT):Promise<unknown>{
 const reader=response.body?.getReader();
 if(!reader)throw Error('Empty dictionary response');
 const chunks:Uint8Array[]=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(value){
    size+=value.byteLength;
    if(size>limit)throw Error('Dictionary response too large');
    chunks.push(value);
   }
  }
 }catch(e){
  await reader.cancel().catch(()=>{});
  throw e;
 }finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
}
