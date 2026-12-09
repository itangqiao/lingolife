import { onUnmounted, ref } from 'vue';
type RecognitionResult={isFinal:boolean;0?:{transcript:string}};
type RecognitionEvent={results:ArrayLike<RecognitionResult>};
type Recognition={
  lang:string;continuous:boolean;interimResults:boolean;maxAlternatives:number;
  onresult:((event:RecognitionEvent)=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;
  start():void;stop():void;abort():void;
};
type RecognitionConstructor=new()=>Recognition;
function constructor(){
  if(typeof window==='undefined'||!window.isSecureContext)return undefined;
  const w=window as unknown as {SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor};
  return w.SpeechRecognition||w.webkitSpeechRecognition;
}
export function useSpeechRecognition(){
  const supported=!!constructor();
  const active=ref(false),finishing=ref(false),transcript=ref(''),partial=ref(''),error=ref('');
  let instance:Recognition|null=null,epoch=0,timer:ReturnType<typeof setTimeout>|null=null;
  function clearTimer(){if(timer!==null){clearTimeout(timer);timer=null}}
  function cancel(){
    epoch++;clearTimer();const previous=instance;instance=null;active.value=false;finishing.value=false;partial.value='';
    if(previous){previous.onresult=null;previous.onerror=null;previous.onend=null;try{previous.abort()}catch{}}
  }
  function reset(){cancel();transcript.value='';error.value=''}
  function stop(){
    if(!instance||!active.value||finishing.value)return;
    finishing.value=true;clearTimer();
    const token=epoch;
    timer=setTimeout(()=>{if(token===epoch){cancel();error.value='识别服务未及时返回，请重试。'}},5000);
    try{instance.stop()}catch{cancel();error.value='无法结束识别，请重试。'}
  }
  function start(locale:'en-US'|'en-GB'){
    if(active.value)return;
    reset();const Recognition=constructor();
    if(!Recognition){error.value='当前浏览器不支持语音识别。';return}
    const token=epoch;
    try{
      const r=new Recognition();instance=r;r.lang=locale;r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
      r.onresult=event=>{
        if(token!==epoch||instance!==r)return;
        const final:string[]=[],interim:string[]=[];
        for(let i=0;i<event.results.length;i++){const item=event.results[i];const text=item[0]?.transcript?.trim();if(text)(item.isFinal?final:interim).push(text)}
        transcript.value=final.join(' ').slice(0,2000);partial.value=interim.join(' ').slice(0,2000);
      };
      r.onerror=event=>{
        if(token!==epoch)return;const reason=event.error;cancel();
        transcript.value='';
        error.value=reason==='not-allowed'||reason==='service-not-allowed'?'麦克风或识别服务未获授权。':reason==='no-speech'?'未检测到有效语音，请重试。':'语音识别失败（'+reason+'），可改用手动转写。';
      };
      r.onend=()=>{
        if(token!==epoch||instance!==r)return;
        clearTimer();instance=null;active.value=false;finishing.value=false;partial.value='';
        if(!transcript.value.trim())error.value='识别服务没有返回最终文本，请重试。';
      };
      active.value=true;r.start();
      timer=setTimeout(()=>{if(token===epoch)stop()},45000);
    }catch{cancel();error.value='无法启动语音识别，请检查浏览器、网络和权限。'}
  }
  onUnmounted(cancel);
  return {supported,active,finishing,transcript,partial,error,start,stop,cancel,reset};
}
