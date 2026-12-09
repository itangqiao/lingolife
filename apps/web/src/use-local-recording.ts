import { computed, onUnmounted, ref } from 'vue';
const MAX_MS=45000,MIN_MS=500,MAX_BYTES=8*1024*1024;
export function useLocalRecording(){
  const supported=typeof window!=='undefined'&&window.isSecureContext&&!!navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined';
  const state=ref<'idle'|'requesting'|'recording'|'stopping'|'ready'>('idle');
  const url=ref(''),durationMs=ref(0),error=ref('');
  const elapsedMs=ref(0);
  const active=computed(()=>['requesting','recording','stopping'].includes(state.value));
  let stream:MediaStream|null=null,recorder:MediaRecorder|null=null,timer:ReturnType<typeof setInterval>|null=null,epoch=0,started=0,stopped=0;
  function cleanup(){
    if(timer!==null){clearInterval(timer);timer=null}
    if(stream){for(const track of stream.getTracks())track.stop();stream=null}
    recorder=null;
  }
  function clearUrl(){if(url.value)URL.revokeObjectURL(url.value);url.value=''}
  function discard(){
    epoch++;
    if(recorder&&recorder.state!=='inactive'){try{recorder.stop()}catch{}}
    cleanup();clearUrl();state.value='idle';durationMs.value=0;elapsedMs.value=0;error.value='';
  }
  function fail(message:string){discard();error.value=message}
  function stop(){
    if(state.value!=='recording'||!recorder)return;
    state.value='stopping';stopped=performance.now();
    if(timer!==null){clearInterval(timer);timer=null}
    try{recorder.stop();if(stream)for(const track of stream.getTracks())track.stop()}catch{fail('无法结束录音，请重新录制。')}
  }
  async function start(){
    if(active.value)return;
    if(!supported){error.value='录音需要支持 MediaRecorder 和麦克风的安全网页（HTTPS 或 localhost）。';return}
    discard();const token=epoch;state.value='requesting';
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(token!==epoch){for(const track of media.getTracks())track.stop();return}
      stream=media;
      const instance=new MediaRecorder(media),chunks:Blob[]=[];let bytes=0;
      recorder=instance;
      instance.ondataavailable=event=>{
        if(token!==epoch||!event.data.size)return;
        bytes+=event.data.size;
        if(bytes>MAX_BYTES){fail('录音文件过大，请缩短录音。');return}
        chunks.push(event.data);
      };
      instance.onerror=()=>{if(token===epoch)fail('录音设备发生错误，请重新录制。')};
      instance.onstop=()=>{
        if(token!==epoch)return;
        const ms=Math.min(MAX_MS,Math.max(0,Math.round((stopped||performance.now())-started)));
        cleanup();
        if(ms<MIN_MS||!bytes){fail('录音太短或没有音频数据，请重试。');return}
        try{const blob=new Blob(chunks,{type:instance.mimeType||chunks[0].type});url.value=URL.createObjectURL(blob);durationMs.value=ms;elapsedMs.value=ms;state.value='ready'}catch{fail('无法创建录音回放。')}
      };
      started=performance.now();stopped=0;instance.start(250);state.value='recording';
      timer=setInterval(()=>{if(token!==epoch)return;elapsedMs.value=Math.min(MAX_MS,Math.round(performance.now()-started));if(elapsedMs.value>=MAX_MS)stop()},150);
    }catch(e){
      if(token!==epoch)return;
      const name=e instanceof DOMException?e.name:'';
      fail(name==='NotAllowedError'?'麦克风权限未授权，请在浏览器中允许后重试。':name==='NotFoundError'?'没有可用麦克风。':'无法启动录音，请检查麦克风和浏览器权限。');
    }
  }
  onUnmounted(discard);
  return {supported,state,url,durationMs,elapsedMs,error,active,start,stop,discard};
}
