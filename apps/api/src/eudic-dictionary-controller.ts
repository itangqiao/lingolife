import {BadGatewayException,BadRequestException,Body,Controller,Post,ServiceUnavailableException,HttpException,HttpStatus} from '@nestjs/common';
import {explainUrl,lookupTerm,parseExplain,type EudicEntry} from './eudic-explain';
import {InFlightLookup} from './eudic-inflight';
import {EudicQuota,retryAfterMs} from './eudic-quota';
const limit=256*1024;
async function limitedJson(response:Response):Promise<unknown>{
 const reader=response.body?.getReader();if(!reader)throw Error('empty');
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(value){size+=value.byteLength;if(size>limit)throw Error('too large');chunks.push(value)}}}
 catch(e){await reader.cancel().catch(()=>{});throw e}
 finally{reader.releaseLock()}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
@Controller('dictionary/eudic')
export class EudicDictionaryController {
 private readonly quota=new EudicQuota();
 private readonly inFlight=new InFlightLookup<{entry:EudicEntry}>();
 @Post('lookup')
 async lookup(@Body() body:unknown){
  const word=lookupTerm(body&&typeof body==='object'&&'word' in body?body.word:undefined);
  if(!word)throw new BadRequestException('请输入有效的英文单词或短语（最多 100 字符）');
  const authorization=process.env.LINGO_EUDIC_AUTHORIZATION?.trim();
  if(!authorization||!/^NIS [^\r\n]+$/.test(authorization))throw new ServiceUnavailableException('请在服务端 .env 配置 LINGO_EUDIC_AUTHORIZATION 后重启服务');
  return this.inFlight.run(word,()=>this.fetchEntry(word,authorization));
 }
 private async fetchEntry(word:string,authorization:string){
  const slot=this.quota.acquire(Date.now());
  if(!slot.ok)throw new HttpException('查询频率保护，请约 '+Math.ceil(slot.retryMs/1000)+' 秒后重试',HttpStatus.TOO_MANY_REQUESTS);
  try{
   const response=await fetch(explainUrl(word),{method:'GET',redirect:'error',headers:{Authorization:authorization,Accept:'application/json','User-Agent':'LingoLife/0.1'},signal:AbortSignal.timeout(8000)});
   if(!response.ok){
    void response.body?.cancel().catch(()=>{});
    if(response.status===401)throw new ServiceUnavailableException('欧路授权认证失败，请检查服务端授权值');
    if(response.status===403||response.status===429){
     const fallback=response.status===403?3600000:60000;
     const wait=retryAfterMs(response.headers.get('Retry-After'),Date.now(),fallback);
     this.quota.pause(Date.now(),wait);
     throw new HttpException('欧路访问受限或查词权限未开通，已暂停自动请求；请核对权限和额度，约 '+Math.ceil(wait/60000)+' 分钟后可重试',HttpStatus.TOO_MANY_REQUESTS);
    }
    if(response.status===404)throw new BadGatewayException('欧路查词接口未找到，请核对官方接口路径及权限');
   }
   if(!response.ok)throw new BadGatewayException('欧路查词服务返回异常');
   const payload=await limitedJson(response);
   const entry=parseExplain(payload,word);
   if(!entry)throw new BadGatewayException('欧路未返回可识别的释义；请核对查词接口权限及响应格式');
   return {entry};
  }catch(e){
   if(e instanceof HttpException)throw e;
   throw new BadGatewayException('欧路查词暂时不可用，请稍后重试');
  }finally{slot.release()}
 }
}
