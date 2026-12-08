// Runtime types and pure helpers. Story prose is stored in PostgreSQL.
export type SeasonLevel='A2'|'B1'|'B2'|'C1';
export type PublishedLevel=Exclude<SeasonLevel,'C1'>;
export type SenseEvidence={level:'A1'|'A2'|'B1'|'B2';sense:string;source:string};
export type Target={text:string;meaning:string;kind:'new'|'review';evidence?:SenseEvidence|null;forms?:string[]};
export type Scene={art:string;caption:string;paragraphs:string[]};
export type RecallRule={from:number;choices:string[]};
export type ChapterPayload={scenes:Scene[];question:string;options:string[];correct:number;prompt:string;reference:string;choices:{label:string;effect:string;nextOpening:string}[];recalls:RecallRule[]};
export type Chapter=ChapterPayload&{id:string;title:string;zh:string;topic:string;targets:Target[]};
export type ImportedChapter=Chapter&{level:PublishedLevel;index:number;volume:number};
export function storyText(c:Pick<Chapter,'scenes'>){return c.scenes.flatMap(s=>s.paragraphs).join('\n\n')}
export function wordCount(text:string){return text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0}
export function recallText(rules:RecallRule[],history:{chapterIndex:number;choice:number}[]){return rules.map(r=>{const choice=history.find(h=>h.chapterIndex===r.from)?.choice;return choice===undefined?'':r.choices[choice]||''}).filter(Boolean).join(' ')}
