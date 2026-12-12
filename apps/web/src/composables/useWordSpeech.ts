import { computed, onMounted, onUnmounted, ref } from 'vue';
import { preferredVoice, type EnglishLocale } from '../utils/word-audio';

export function useWordSpeech(){
  const supported=typeof window!=='undefined'&&'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
  const voices=ref<SpeechSynthesisVoice[]>([]),locale=ref<EnglishLocale>('en-US');
  const playing=ref(false),error=ref(''),spokenText=ref('');
  const voice=computed(()=>preferredVoice(voices.value,locale.value));
  const voiceLabel=computed(()=>voice.value?voice.value.name+(voice.value.localService?' · 本地语音':' · 可能使用在线语音'):'请求 '+locale.value+'，实际音色由浏览器决定');
  let epoch=0,active:SpeechSynthesisUtterance|null=null;
  function refreshVoices(){if(supported)voices.value=window.speechSynthesis.getVoices()}
  function stop(){epoch++;const hadActive=!!active;active=null;playing.value=false;spokenText.value='';if(supported&&hadActive)window.speechSynthesis.cancel()}
  function play(text:string,slow=false,complete?:()=>void){
    if(!supported||!text.trim()){error.value='当前浏览器无法朗读此内容。';return}
    stop();error.value='';refreshVoices();
    const token=epoch,utterance=new SpeechSynthesisUtterance(text);
    utterance.lang=locale.value;utterance.rate=slow?.7:1;
    if(voice.value)utterance.voice=voice.value;
    active=utterance;playing.value=true;spokenText.value=text;
    const finish=(ok:boolean,message='')=>{
      if(token!==epoch||active!==utterance)return;
      active=null;playing.value=false;spokenText.value='';
      if(ok)complete?.();else error.value=message;
    };
    utterance.onend=()=>finish(true);
    utterance.onerror=event=>finish(false,'朗读失败（'+event.error+'），请检查浏览器语音或尝试另一口音。');
    try{window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance)}catch{finish(false,'浏览器无法启动朗读。')}
  }
  onMounted(()=>{refreshVoices();if(supported)window.speechSynthesis.addEventListener('voiceschanged',refreshVoices)});
  onUnmounted(()=>{stop();if(supported)window.speechSynthesis.removeEventListener('voiceschanged',refreshVoices)});
  return {supported,locale,voiceLabel,playing,error,spokenText,play,stop};
}
