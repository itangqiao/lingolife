import { BadRequestException } from '@nestjs/common';
import { Mastery } from '@prisma/client';
import { normalizeName, normalizeWord } from '../../shared/normalize';

type RecordValue = Record<string, unknown>;
function record(value: unknown): value is RecordValue { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export type LegacyWord = { text:string; normalized:string; meaning:string; example:string; part:string; phonetic:string; mastery:Mastery };
export type LegacyBank = { sourceId:string; name:string; nameKey:string; words:string[] };
export type LegacyData = { words:LegacyWord[]; banks:LegacyBank[]; currentBankId:string|null; hasReading:boolean };
const mastery:Record<string,Mastery>={new:Mastery.NEW,passive:Mastery.PASSIVE,learning:Mastery.LEARNING,active:Mastery.ACTIVE};
export function parseLegacy(value: unknown): LegacyData {
  if (!record(value) || value.format !== 'lingolife-backup' || value.version !== 1 || !record(value.state) || !Array.isArray(value.state.words)) throw new BadRequestException('请选择有效的 LingoLife 原型备份文件');
  const state=value.state;
  const sourceWords=state.words as unknown[];
  if (sourceWords.length > 50000) throw new BadRequestException('备份词汇过多，最多支持 50000 词');
  const seen=new Set<string>();
  const words=sourceWords.map((raw:unknown):LegacyWord=>{
    if(!record(raw)||typeof raw.word!=='string'||!raw.word.trim()||raw.word.length>200||typeof raw.meaning!=='string'||raw.meaning.length>2000||typeof raw.status!=='string'||!Object.hasOwn(mastery,raw.status)|| (raw.example!==undefined&&(typeof raw.example!=='string'||raw.example.length>4000))) throw new BadRequestException('备份中的词汇数据无效');
    const normalized=normalizeWord(raw.word);if(seen.has(normalized))throw new BadRequestException('备份中存在重复词汇，请先在原型中整理');seen.add(normalized);
    return {text:raw.word.trim().replace(/\s+/gu,' '),normalized,meaning:raw.meaning==='待补充释义'?'':raw.meaning,example:typeof raw.example==='string'?raw.example:'',part:typeof raw.part==='string'?raw.part.slice(0,100):'',phonetic:typeof raw.phon==='string'?raw.phon.slice(0,200):'',mastery:mastery[raw.status]};
  });
  if(Array.isArray(state.banks)&&state.banks.length>1000)throw new BadRequestException('备份词库过多，最多支持 1000 个');
  if(state.banks!==undefined&&!Array.isArray(state.banks))throw new BadRequestException('备份中的词库数据无效');
  const sourceIds=new Set<string>();
  let totalLinks=0;
  const banks=(state.banks||[] as unknown[]).map((raw:unknown):LegacyBank=>{
    if(!record(raw)||typeof raw.id!=='string'||!raw.id||sourceIds.has(raw.id)||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>120||!Array.isArray(raw.words)||raw.words.length>50000)throw new BadRequestException('备份中的词库数据无效');
    totalLinks+=raw.words.length;if(totalLinks>200000)throw new BadRequestException('备份中的词库关联过多');
    sourceIds.add(raw.id);const keys=new Set<string>();for(const value of raw.words){if(typeof value!=='string'||!seen.has(normalizeWord(value)))throw new BadRequestException('词库引用了不存在的词汇');keys.add(normalizeWord(value))}
    return {sourceId:raw.id,name:raw.name.trim().replace(/\s+/gu,' '),nameKey:normalizeName(raw.name),words:[...keys]};
  });
  if(state.currentBank!=null&&(typeof state.currentBank!=='string'||!sourceIds.has(state.currentBank))) throw new BadRequestException('当前目标词库不存在');
  if(value.reading!=null&&(!record(value.reading)||!record(value.reading.doc)||typeof value.reading.doc.name!=='string'||typeof value.reading.doc.text!=='string'||!Number.isInteger(value.reading.index)||Number(value.reading.index)<0))throw new BadRequestException('备份中的阅读材料无效');
  return {words,banks,currentBankId:typeof state.currentBank==='string'?state.currentBank:null,hasReading:value.reading!=null};
}
