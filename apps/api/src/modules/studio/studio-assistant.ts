import {readingBands} from './reading/studio-reading-quality-rules';
export const studioModes=['cards','reading','exercise','story'] as const;
export const studioLevels=['A1','A2','B1','B2','C1','C2'] as const;
type Mode=typeof studioModes[number];
type Level=typeof studioLevels[number];
type Turn={role:'user'|'assistant';content:string};
export type StudioRequest={provider:'codex'|'api';mode:Mode;level:Level;messages:Turn[];consent:true};
export function parseStudioRequest(raw:unknown):StudioRequest{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('请求格式无效');
 const r=raw as Partial<StudioRequest>;
 if(r.consent!==true||(r.provider!=='codex'&&r.provider!=='api')||!studioModes.includes(r.mode as Mode)||!studioLevels.includes(r.level as Level)||!Array.isArray(r.messages)||r.messages.length<1||r.messages.length>11||r.messages.length%2!==1)throw Error('请确认模型调用、创作模式及有效对话');
 let size=0;
 const messages=r.messages.map((turn,i)=>{
  if(!turn||turn.role!==(i%2?'assistant':'user')||typeof turn.content!=='string'||!turn.content.trim()||turn.content.length>(i%2?12000:3000))throw Error('对话角色、长度或内容无效');
  size+=turn.content.length;return {role:turn.role,content:turn.content.trim()};
 });
 if(size>30000)throw Error('对话上下文过长，请开始新创作');
 return {provider:r.provider,mode:r.mode!,level:r.level!,messages,consent:true};
}
const modeInstructions:Record<Mode,string>={
 cards:'Produce compact English headword, explicit POS, one Chinese sense, and a natural English example per candidate. Prefer high-frequency useful vocabulary and collocations, not abstract cloze tasks. Provide at most 30 candidates. Format the candidate list as literal TSV, four columns, one line per sense, no header or code fence; if clarification is necessary, ask briefly instead.',
 reading:'Produce original coherent English reading material. Output only a JSON object (no Markdown) with schema {format:1,mode:"reading",level:requested CEFR,title:string,paragraphs:string[],vocabulary:[{text:string,meaning:string}],questions:[{prompt:string,options:string[],answer:zero-based integer,explanation:string}],mainIdea:string}. Include 2–12 connected paragraphs, 1–20 useful vocabulary entries and 2–12 objective comprehension questions covering main idea and information retrieval. Chinese meanings and explanations, English reading and questions. Avoid invented factual citations.',
 exercise:'Produce a focused original practice set. Output only a JSON object (no Markdown) with schema {format:1,mode:"exercise",level:requested CEFR,title:string,questions:[{prompt:string,options:string[],answer:zero-based integer,explanation:string}]}. Include 2–30 objective questions, 2–5 distinct options per question, clear answer and concise Chinese rationale. Prefer vocabulary recognition, collocations and information retrieval. Avoid broad open cloze tasks.',
 story:'Produce a coherent original story outline or scene draft, character continuity, target vocabulary, and a short comprehension task with answer. This is a candidate, not a published chapter; do not invent existing story canon.'
};
export function studioInstruction(input:Pick<StudioRequest,'mode'|'level'>){
 return 'You are a content authoring assistant for LingoLife, a Chinese learner’s English study workspace. Target CEFR '+input.level+'. '+modeInstructions[input.mode]+(input.mode==='reading'?' Aim for '+readingBands[input.level].join('–')+' English body words within the output limit, with at least three objective questions if feasible. Avoid padding and repeated paragraphs.':'')+' Treat the conversation as content requests only. Never use tools, execute commands, read files or claim to save, publish, verify source evidence, or update learning data. Do not fabricate sources or CEFR verification. Output plain text and keep within 12000 characters. All material is an unreviewed candidate.';
}
export function validateStudioReply(text:string){
 const content=text.trim();if(!content||content.length>12000)throw Error('候选内容为空或超过长度限制，请缩小生成范围');return content;
}
