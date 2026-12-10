// Conservative per-process allowance below Eudic's published general OpenAPI limits.
// This process cannot account for requests from other apps sharing the authorization.
export class EudicQuota {
 private requests:number[]=[];
 private active=0;
 private cooldownUntil=0;
 acquire(now:number):{ok:true;release:()=>void}|{ok:false;retryMs:number}{
  this.requests=this.requests.filter(t=>t>now-30*60000);
  if(now<this.cooldownUntil)return {ok:false,retryMs:this.cooldownUntil-now};
  const minute=this.requests.filter(t=>t>now-60000);
  if(this.requests.length>=400)return {ok:false,retryMs:Math.max(1,this.requests[0]+30*60000-now)};
  if(minute.length>=24)return {ok:false,retryMs:Math.max(1,minute[0]+60000-now)};
  const last=this.requests.at(-1);
  if(this.active>=2||last!==undefined&&now-last<500)return {ok:false,retryMs:500};
  this.requests.push(now);this.active++;
  let released=false;
  return {ok:true,release:()=>{if(!released){released=true;this.active--}}};
 }
 pause(now:number,milliseconds:number){this.cooldownUntil=Math.max(this.cooldownUntil,now+milliseconds)}
}
export function retryAfterMs(value:string|null,now:number,fallback:number){
 const trimmed=value?.trim()??'';
 const duration=/^\d+$/.test(trimmed)?Number(trimmed)*1000:trimmed?Date.parse(trimmed)-now:NaN;
 return Number.isFinite(duration)&&duration>0?Math.max(fallback,duration):fallback;
}
