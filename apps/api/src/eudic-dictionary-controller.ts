import {BadGatewayException,BadRequestException,Body,Controller,Post,ServiceUnavailableException,HttpException,HttpStatus} from '@nestjs/common';
import {explainUrl,lookupTerm,parseExplain} from './eudic-explain';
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
 private active=0;
 private lastRequest=0;
 @Post('lookup')
 async lookup(@Body() body:unknown){
  const word=lookupTerm(body&&typeof body==='object'&&'word' in body?body.word:undefined);
  if(!word)throw new BadRequestException('请输入有效的英文单词或短语（最多 100 字符）');
  const authorization=process.env.LINGO_EUDIC_AUTHORIZATION?.trim();
  if(!authorization||!/^NIS [^\r\n]+$/.test(authorization))throw new ServiceUnavailableException('请在服务端 .env 配置 LINGO_EUDIC_AUTHORIZATION 后重启服务');
  if(this.active>=2||Date.now()-this.lastRequest<500)throw new HttpException('查询过于频繁，请稍后重试',HttpStatus.TOO_MANY_REQUESTS);
  this.active++;this.lastRequest=Date.now();
  try{
   const response=await fetch(explainUrl(word),{method:'GET',redirect:'error',headers:{Authorization:authorization,Accept:'application/json','User-Agent':'LingoLife/0.1'},signal:AbortSignal.timeout(8000)});
   if(response.status===401||response.status===403)throw new ServiceUnavailableException('欧路授权无效或当前账号缺少查词权限');
   if(response.status===429)throw new HttpException('欧路查词频率受限，请稍后重试',HttpStatus.TOO_MANY_REQUESTS);
   if(response.status===404)return {entry:null};
   if(!response.ok)throw new BadGatewayException('欧路查词服务返回异常');
   const payload=await limitedJson(response);
   const entry=parseExplain(payload,word);
   if(!entry)throw new BadGatewayException('欧路未返回可识别的释义；请核对查词接口权限及响应格式');
   return {entry};
  }catch(e){
   if(e instanceof HttpException)throw e;
   throw new BadGatewayException('欧路查词暂时不可用，请稍后重试');
  }finally{this.active--}
 }
}
