import {createHash} from 'node:crypto';
export const fillFields=['meaning','part','phonetic'] as const;
export type FillField=typeof fillFields[number];
export type FillValues=Partial<Record<FillField,string>>;
type Word={id:string;text:string;normalized:string;mastery:string;meaning:string;part:string;phonetic:string};
type Ref={snapshotId:string;normalized:string;translation:string;part:string;phonetic:string};
const limits={meaning:2000,part:100,phonetic:200};
export function blankFill(word:Word,values:FillValues){
 const result:FillValues={};
 if(word.mastery!=='NEW')return result;
 for(const field of fillFields){const value=values[field];if(word[field]===''&&typeof value==='string'&&value.trim()&&value.length<=limits[field])result[field]=value.trim()}
 return result;
}
export function dictionaryFill(word:Word,ref:Ref){
 if(ref.normalized!==word.normalized)return null;
 const values=blankFill(word,{meaning:ref.translation,part:ref.part,phonetic:ref.phonetic});
 if(!values.meaning)return null;
 const token=createHash('sha256').update(JSON.stringify([word.id,word.text,word.normalized,ref.snapshotId,values])).digest('hex');
 return {snapshotId:ref.snapshotId,values,token};
}
