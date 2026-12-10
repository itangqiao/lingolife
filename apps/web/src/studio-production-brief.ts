import type {ProductionSuggestion} from './studio-production-types';
export type ProductionBrief={mode:'cards'|'reading'|'exercise'|'story';level:'A1'|'A2'|'B1'|'B2'|'C1'|'C2';prompt:string};
export function buildProductionBrief(s:ProductionSuggestion):ProductionBrief{
 const matrixMode=s.target.type==='coverage'?(s.target.id==='topic-items'?'cards':s.target.id==='reading-passages'?'reading':'exercise'):null;
 const mode=matrixMode??(s.kind==='bank'?'cards':s.kind==='coverage'||s.kind==='review'?'story':s.kind==='recurrence'?'reading':'exercise');
 const level=(['A1','A2','B1','B2','C1','C2'] as const).find(l=>l===s.level)??'B1';
 const direction=mode==='cards'?'请先核对目标词清单，再生成独立义项、词性、释义及自然例句。':mode==='story'?'规划连贯的故事场景、目标词、理解题和自然复现；保留已有剧情约束。':mode==='reading'?'创作一篇完整的分级读物，目标词在自然上下文中复现，附主旨及定位问题。':'先分析需要修正的内容，提出有依据的修改及候选练习。';
 const prompt=['生产任务：'+s.title,'目标等级：'+level+'（无明确等级时为可调整的默认值）','任务依据：'+s.detail.slice(0,1800),direction,'以人工核对后提供的词表、原文及来源为准；不得编造引用或已完成的审核。生成候选后逐项检查。'].join('\n').slice(0,3000);
 return {mode,level,prompt};
}
