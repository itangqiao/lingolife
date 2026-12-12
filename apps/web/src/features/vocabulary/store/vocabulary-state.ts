import { inject, provide, ref, type InjectionKey } from 'vue';
import { createLatestRequestGate } from '../../../utils/latest-request';
import { api } from '../../../api/client';
import type { Bank, Word } from '../../../types/vocabulary';

function createVocabularyState(){
  const banks=ref<Bank[]>([]),current=ref<string|null>(null),allWords=ref<Word[]>([]);
  const busy=ref(false),error=ref(''),message=ref(''),loaded=ref(false);
  let pending=0;
  const refreshGate=createLatestRequestGate();
  async function refresh(){
    const ticket=refreshGate.begin();
    try{
      const [result,words]=await Promise.all([api<{banks:Bank[];currentBankId:string|null}>('/banks'),api<Word[]>('/words')]);
      if(!refreshGate.isCurrent(ticket))return;
      banks.value=result.banks;current.value=result.currentBankId;allWords.value=words;loaded.value=true;
    }catch(e){if(refreshGate.isCurrent(ticket))throw e}
  }
  async function run(action:()=>Promise<void>){if(pending++===0){error.value='';message.value=''}busy.value=true;try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=--pending>0}}
  return {banks,current,allWords,busy,error,message,loaded,refresh,run};
}
const vocabularyKey:InjectionKey<ReturnType<typeof createVocabularyState>>=Symbol('vocabulary');
export function provideVocabulary(){
  const state=createVocabularyState();
  provide(vocabularyKey,state);
  return state;
}
export function useVocabulary(){
  const state=inject(vocabularyKey);
  if(!state)throw new Error('Vocabulary state requires the application layout');
  return state;
}
