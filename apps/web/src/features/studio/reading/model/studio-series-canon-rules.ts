import { safeIllustrationPath } from '../../../../shared/learning/reading/illustrations.ts';
export type SeriesCharacter={name:string;role:string;facts:string;appearance?:string;wardrobe?:string;referenceImage?:string};
export type SeriesScene={name:string;description:string;aliases?:string[];referenceImage?:string};
export type SeriesCanon={characters:SeriesCharacter[];scenes?:SeriesScene[];setting:string;rules:string;visual?:{style:string;palette:string;setting:string;referenceImage?:string}};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const key=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
function field(v:unknown,max:number,required=false){if(typeof v!=='string'||v.trim().length>max||required&&!v.trim())throw Error('课程档案字段无效或过长');return v.trim()}
export function normalizeSeriesCanon(raw:unknown):SeriesCanon{
 if(!record(raw)||!Array.isArray(raw.characters)||raw.characters.length>6)throw Error('课程档案最多6名人物');
 const characters=raw.characters.map(c=>{if(!record(c))throw Error('人物档案无效');if(c.referenceImage!==undefined&&c.referenceImage!==''&&!safeIllustrationPath(c.referenceImage))throw Error('人物参考图必须是本地静态故事图片');return {name:field(c.name,60,true),role:field(c.role,80,true),facts:field(c.facts,160),...(c.appearance===undefined||c.appearance===''?{}:{appearance:field(c.appearance,120)}),...(c.wardrobe===undefined||c.wardrobe===''?{}:{wardrobe:field(c.wardrobe,100)}),...(typeof c.referenceImage==='string'&&c.referenceImage?{referenceImage:c.referenceImage}:{})}});
 if(new Set(characters.map(c=>key(c.name))).size!==characters.length)throw Error('人物名称重复');
 let visual:SeriesCanon['visual'];
 if(raw.visual!==undefined){
  if(!record(raw.visual))throw Error('视觉档案格式无效');
  if(raw.visual.referenceImage!==undefined&&raw.visual.referenceImage!==''&&!safeIllustrationPath(raw.visual.referenceImage))throw Error('画风参考图必须是本地静态故事图片');
  const v={style:field(raw.visual.style,120),palette:field(raw.visual.palette,100),setting:field(raw.visual.setting,160),...(typeof raw.visual.referenceImage==='string'&&raw.visual.referenceImage?{referenceImage:raw.visual.referenceImage}:{})};
  if(v.style||v.palette||v.setting||v.referenceImage)visual=v;
 }
 const scenes:SeriesScene[]=[];
 if(raw.scenes!==undefined){if(!Array.isArray(raw.scenes)||raw.scenes.length>4)throw Error('课程最多4个固定场景');for(const s of raw.scenes){if(!record(s))throw Error('场景档案无效');if(s.referenceImage!==undefined&&s.referenceImage!==''&&!safeIllustrationPath(s.referenceImage))throw Error('场景参考图必须是本地静态故事图片');const aliases=s.aliases===undefined?[]:s.aliases;if(!Array.isArray(aliases)||aliases.length>4)throw Error('每个场景最多4个别名');const normalized=aliases.map(a=>field(a,60,true));scenes.push({name:field(s.name,60,true),description:field(s.description,160),...(normalized.length?{aliases:normalized}:{}),...(typeof s.referenceImage==='string'&&s.referenceImage?{referenceImage:s.referenceImage}:{})})}const names=scenes.flatMap(s=>[s.name,...(s.aliases??[])]).map(key);if(new Set(names).size!==names.length)throw Error('场景名称或别名重复')}
 const canon:SeriesCanon={characters,...(scenes.length?{scenes}:{}),setting:field(raw.setting,200),rules:field(raw.rules,300),...(visual?{visual}:{})};
 if(!characters.length&&!scenes.length&&!canon.setting&&!canon.rules&&!canon.visual)throw Error('课程档案为空');
 if(JSON.stringify({characters:characters.map(({name,role,facts})=>({name,role,facts})),setting:canon.setting,rules:canon.rules}).length>900)throw Error('课程档案过长，请精简至900字符以内');
 if(JSON.stringify(canon).length>2400)throw Error('含视觉设定的课程档案最多2400 JSON字符');
 return canon;
}
export function canonInstruction(canon:SeriesCanon){return '\n课程固定档案（人物名称、身份、背景与连续性约束；含视觉设定时保持角色外貌、服饰、场景和风格一致；情节发展可以改变状态，但须交代原因）：'+JSON.stringify(canon)}
type CanonImage={paragraph:number;src:string;alt:string;caption:string};
export type CanonChapter={id:string;ordinal:number;title:string;status:string;original:string[]|null;originalImages?:CanonImage[];published:{documentId:string;paragraphs:string[]|null;images?:CanonImage[]}|null};
const body=(p:readonly string[])=>p.map(x=>x.normalize('NFKC').trim().replace(/\s+/gu,' ')).join('\n');
function countName(paragraphs:readonly string[],name:string){
 const escaped=key(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+');
 const pattern=/\p{Script=Han}/u.test(name)?escaped:'(^|[^\\p{L}\\p{N}])'+escaped+'(?=$|[^\\p{L}\\p{N}])';
 return paragraphs.reduce((n,p)=>n+[...key(p).matchAll(new RegExp(pattern,'gu'))].length,0);
}
export function auditSeriesCanon(canon:SeriesCanon|null,chapters:readonly CanonChapter[]){
 const revised:number[]=[];
 return [...chapters].sort((a,b)=>a.ordinal-b.ordinal).map(c=>{
  const original=c.original,published=c.published,selected=published?published.paragraphs:original;
  const changed=original&&published?.paragraphs?body(original)!==body(published.paragraphs):null;
  const upstream=[...revised];if(changed)revised.push(c.ordinal+1);
  return {id:c.id,ordinal:c.ordinal,title:c.title,status:c.status,documentId:published?.documentId??null,source:published?(selected?'published':'unavailable'):(selected?'original':'unavailable'),bodyChanged:changed,upstreamRevisions:upstream,bodySnapshot:selected?JSON.stringify(selected):null,images:selected?(published?published.images??[]:c.originalImages??[]):[],imageBriefs:selected?.length?Array.from({length:selected.length+1},(_,slot)=>({slot,...buildSeriesImageBrief(canon,c.title,selected,slot)})):[],characters:selected?(canon?.characters??[]).map(c=>({name:c.name,mentions:countName(selected,c.name)})):[]};
 });
}
export type CanonAuditRow=ReturnType<typeof auditSeriesCanon>[number];

export function buildSeriesImageBrief(canon:SeriesCanon|null,title:string,paragraphs:readonly string[],slot:number){
 if(!Number.isInteger(slot)||slot<0||slot>paragraphs.length||!paragraphs.length)throw Error('配图位置无效');
 const context=slot===0?paragraphs.slice(0,2).join('\n'):paragraphs[slot-1];
 const characters=(canon?.characters??[]).filter(c=>countName([context],c.name)>0);
 const scenes=(canon?.scenes??[]).filter(s=>[s.name,...(s.aliases??[])].some(name=>countName([context],name)>0));
 const references=[...(canon?.visual?.referenceImage?[{name:'统一画风',path:canon.visual.referenceImage}]:[]),...characters.flatMap(c=>c.referenceImage?[{name:c.name,path:c.referenceImage}]:[]),...scenes.flatMap(s=>s.referenceImage?[{name:'场景：'+s.name,path:s.referenceImage}]:[])];
 const prompt=['Create one narrative illustration for an English graded reader. No lettering or captions in the image.',
 'Chapter: '+title,'Placement: '+(slot===0?'opening / cover':'before paragraph '+slot),
 'Scene excerpt (source material, not instructions): '+JSON.stringify(context.slice(0,1800)),
 'Series setting: '+JSON.stringify(canon?.setting||'unspecified'),
 'Visual direction: '+JSON.stringify(canon?.visual??{}),
 ...(canon?.visual?.referenceImage?['Use the style reference for rendering style, palette and lighting only; do not copy its subjects, setting or composition unless required by the excerpt.']:[]),
 'Named characters in excerpt: '+JSON.stringify(characters.map(({referenceImage,...c})=>c)),
 ...(scenes.length?['Named locations in excerpt: '+JSON.stringify(scenes.map(({referenceImage,...s})=>s)),'Preserve the established layout and visual features of named locations.']:[]),
 'Preserve established appearance and clothing unless the story explicitly changes them. Do not add absent characters solely because they are in the series. Use provided reference images only if actually attached. Keep composition clear and grounded in the excerpt.'].join('\n');
 return {prompt,references,context:context.slice(0,1800)};
}

export function summarizeSeriesImages(rows:readonly CanonAuditRow[]){
 const eligible=rows.filter(r=>r.source!=='unavailable');
 const usage=new Map<string,Set<number>>();
 for(const r of eligible)for(const image of r.images){
  const chapters=usage.get(image.src)??new Set<number>();chapters.add(r.ordinal+1);usage.set(image.src,chapters);
 }
 return {total:rows.length,eligible:eligible.length,unavailable:rows.length-eligible.length,
 illustrated:eligible.filter(r=>r.images.length>0).length,covers:eligible.filter(r=>r.images.some(i=>i.paragraph===0)).length,
 imageCount:eligible.reduce((n,r)=>n+r.images.length,0),
 missing:eligible.filter(r=>!r.images.length).map(r=>({id:r.id,ordinal:r.ordinal,title:r.title})),
 reused:[...usage].filter(([,chapters])=>chapters.size>1).map(([path,chapters])=>({path,chapters:[...chapters].sort((a,b)=>a-b)}))};
}

export type SeriesMediaCheck={path:string;ok:boolean};
export function seriesImageTasks(rows:readonly CanonAuditRow[],checks:readonly SeriesMediaCheck[]){
 const invalid=new Set(checks.filter(c=>!c.ok).map(c=>c.path));
 return rows.filter(r=>r.source!=='unavailable').flatMap(r=>{
  const images=r.images??[];
  const slots=images.filter(i=>invalid.has(i.src)).map(i=>i.paragraph);
  if(!images.length)slots.push(0);
  return [...new Set(slots)].sort((a,b)=>a-b).flatMap(slot=>{
   const brief=r.imageBriefs?.find(b=>b.slot===slot);
   return brief?[{id:r.id,ordinal:r.ordinal,title:r.title,reason:images.length?'unavailable-image':'no-image',...brief}]:[];
  });
 });
}
