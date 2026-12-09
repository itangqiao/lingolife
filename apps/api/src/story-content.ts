// Runtime types and pure helpers. Story prose is stored in PostgreSQL.
export type SeasonLevel='A2'|'B1'|'B2'|'C1';
export type PublishedLevel=Exclude<SeasonLevel,'C1'>;
export type SenseEvidence={level:'A1'|'A2'|'B1'|'B2';sense:string;source:string};
export type Target={text:string;meaning:string;kind:'new'|'review';evidence?:SenseEvidence|null;forms?:string[]};
export type StoryMediaType='image'|'gif'|'video';
export type StorySceneMedia={type:StoryMediaType;src:string;poster?:string;alt:string};
export type Scene={art:string;caption:string;paragraphs:string[];media?:StorySceneMedia};

const mediaExtensions:Record<StoryMediaType,string[]>={image:['webp','avif','png','jpg','jpeg'],gif:['gif'],video:['webm','mp4']};
export function isValidStoryMediaPath(path:unknown,type:unknown):path is string {
 if(typeof path!=='string'||!['image','gif','video'].includes(String(type)))return false;
 if(path.length>300||!path.startsWith('/media/story/')||path.includes('..')||path.includes(String.fromCharCode(92))||path.includes('//')||/[?#%]/.test(path))return false;
 const extension=path.slice(path.lastIndexOf('.')+1).toLowerCase();
 return mediaExtensions[type as StoryMediaType].includes(extension);
}
export function isValidStorySceneMedia(media:unknown):media is StorySceneMedia {
 if(!media||typeof media!=='object')return false;
 const item=media as Partial<StorySceneMedia>;
 if(!['image','gif','video'].includes(String(item.type)))return false;
 if(typeof item.alt!=='string'||!item.alt.trim()||item.alt.length>200||!isValidStoryMediaPath(item.src,item.type))return false;
 if(item.poster!==undefined&&!isValidStoryMediaPath(item.poster,'image'))return false;
 return item.type==='image'||!!item.poster;
}
export type RecallRule={from:number;choices:string[]};
export type ChapterPayload={scenes:Scene[];question:string;options:string[];correct:number;prompt:string;reference:string;choices:{label:string;effect:string;nextOpening:string}[];recalls:RecallRule[]};
export type Chapter=ChapterPayload&{id:string;title:string;zh:string;topic:string;targets:Target[]};
export type ImportedChapter=Chapter&{level:PublishedLevel;index:number;volume:number};
export function storyText(c:Pick<Chapter,'scenes'>){return c.scenes.flatMap(s=>s.paragraphs).join('\n\n')}
export function wordCount(text:string){return text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0}
export function recallText(rules:RecallRule[],history:{chapterIndex:number;choice:number}[]){return rules.map(r=>{const choice=history.find(h=>h.chapterIndex===r.from)?.choice;return choice===undefined?'':r.choices[choice]||''}).filter(Boolean).join(' ')}
