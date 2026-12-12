import {computed,onMounted,onBeforeUnmount,ref,watch,type Ref} from 'vue';
import {IDLE_MS,TIMING_PREFIX,newClock,tickClock,takeClock,timingSample,readTiming,type TimingSample} from '../../../shared/learning/timing/breadth-timing';
import {syncActiveTiming} from '../../../shared/learning/timing/sync-active-timing';
export function useActiveStudyClock(eligible:Readonly<Ref<boolean>>,region:Readonly<Ref<HTMLElement|null>>){
 const clock=ref(newClock(performance.now())),mounted=ref(false);
 const foreground=()=>mounted.value&&eligible.value&&document.visibilityState==='visible'&&document.hasFocus();
 function update(interaction=false){clock.value=tickClock(clock.value,performance.now(),foreground(),interaction)}
 const active=computed(()=>clock.value.eligible&&clock.value.last-clock.value.interaction<IDLE_MS);
 const seconds=computed(()=>Math.floor(clock.value.elapsed/1000));
 function interaction(event:Event){if(event.isTrusted&&event.target instanceof Node&&region.value?.contains(event.target)&&foreground())update(true)}
 function transition(){update()}
 function take(){update();const sample=takeClock(clock.value);clock.value=sample.clock;return sample.milliseconds}
 function reset(){clock.value=tickClock(newClock(performance.now()),performance.now(),foreground())}
 let timer:number|undefined;
 watch(eligible,transition,{flush:'sync'});
 onMounted(()=>{
  mounted.value=true;
  window.addEventListener('focus',transition);window.addEventListener('blur',transition);
  document.addEventListener('visibilitychange',transition);
  document.addEventListener('pointerdown',interaction,true);document.addEventListener('keydown',interaction,true);
  timer=window.setInterval(transition,1000);transition();
 });
 onBeforeUnmount(()=>{
  mounted.value=false;
  if(timer!==undefined)window.clearInterval(timer);
  window.removeEventListener('focus',transition);window.removeEventListener('blur',transition);
  document.removeEventListener('visibilitychange',transition);
  document.removeEventListener('pointerdown',interaction,true);document.removeEventListener('keydown',interaction,true);
 });
 return {active,seconds,take,reset};
}
export function useBreadthTiming(eligible:Readonly<Ref<boolean>>,region:Readonly<Ref<HTMLElement|null>>){
 const clock=useActiveStudyClock(eligible,region),storageError=ref('');
 onMounted(()=>{try{readTiming(localStorage,Date.now(),true)}catch{storageError.value='浏览器计时记录暂不可用。'}});
 function save(value:TimingSample){
  const sample=timingSample(value);if(!sample)return;
  try{const key=TIMING_PREFIX+sample.id;if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(sample));storageError.value=''}
  catch{storageError.value='计时样本无法保存；已提交的词汇学习记录仍然有效。'}
  void syncActiveTiming([{...sample,kind:'breadth'}]).catch(()=>{storageError.value='服务器计时同步失败，可在学习计划中重试本机样本。'})
 }
 return {...clock,storageError,save};
}
