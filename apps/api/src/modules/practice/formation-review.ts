import {createHash} from 'node:crypto';
import {formationLessons} from '../vocabulary/words/word-formation';
import {candidateBases,type AnalysisWord} from './formation-vocabulary';
import {familyBlank} from '../vocabulary/words/word-family';
export type ReviewWord=AnalysisWord&{example?:string};
export type ReviewPair={lessonId:string;base:string;derived:string};
export function relationKey(pair:ReviewPair){return createHash('sha256').update(JSON.stringify([pair.lessonId,pair.base,pair.derived])).digest('hex')}
export function reviewFingerprint(pair:ReviewPair,base:ReviewWord,derived:ReviewWord){
 return createHash('sha256').update(JSON.stringify([relationKey(pair),...[base,derived].map(w=>[w.id,w.normalized,w.part,w.meaning,w.example||''])])).digest('hex');
}
const aliases:Record<string,string>={'n':'noun','noun':'noun','名词':'noun','v':'verb','verb':'verb','动词':'verb','vt':'verb','vi':'verb','adj':'adjective','adjective':'adjective','形容词':'adjective','adv':'adverb','adverb':'adverb','副词':'adverb'};
export function exactPart(value:string){return aliases[value.trim().toLowerCase().replace(/\.$/,'')]||null}
export function reviewEligibility(pair:ReviewPair,base:ReviewWord,derived:ReviewWord){
 const rule=formationLessons.find(l=>l.id===pair.lessonId);
 if(!rule||base.normalized!==pair.base||derived.normalized!==pair.derived||!candidateBases(pair.derived,pair.lessonId).includes(pair.base))return '候选关系已变化';
 if(!base.meaning.trim()||!derived.meaning.trim())return '双方释义须完整';
 if(exactPart(base.part)!==rule.from||exactPart(derived.part)!==rule.to)return '双方词性须明确并符合该规律';
 return '';
}
export function reviewedMember(word:ReviewWord){
 const part=exactPart(word.part);
 if(!part||!word.meaning.trim())throw Error('Invalid reviewed member');
 const example=(word.example||'').trim();
 return {text:word.text,normalized:word.normalized,part,meaning:word.meaning,example:familyBlank(example,word.normalized)?example:'',source:'manual'};
}
