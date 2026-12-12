import type {CreationAsset} from './studio-library';
import type {DraftEntry} from '../../../curation/model/curation-drafts';
export type CatalogKind='cards'|'reading'|'exercise'|'story';
export type CatalogState='candidate'|'draft'|'published'|'saved'|'undone'|'history';
export type CatalogRow={key:string;kind:CatalogKind;state:CatalogState;title:string;level:string|null;updatedAt:string|null;source:'local'|'database';action:'candidate'|'bank'|'chapter'|'reading'|'exercise';id:string;version?:number;detail:string;reviewKey?:string};
type Chapter={id:string;level:string;latest:{id?:string;title:string;version:number;createdAt:string;publishedAt:string|null}|null;published:{id?:string;title:string;version:number;createdAt:string;publishedAt:string|null}|null};
export type ExerciseRecord={id:string;assetId:string;title:string;level:string;version:number;createdAt:string;publishedAt:string|null};
export type CatalogRemote={reading:{documentId:string;assetId:string;level:string;createdAt:string;document:{name:string}}[];exercises:ExerciseRecord[];publishedExercises:ExerciseRecord[];batches:{id:string;bankId:string;bankName:string;created:number;submitted:number;createdAt:string;undoneAt:string|null}[];limited:boolean;limit:number};
export const kindLabels:Record<CatalogKind,string>={cards:'词卡',reading:'阅读',exercise:'训练',story:'故事'};
export const stateLabels:Record<CatalogState,string>={candidate:'本机候选',draft:'待审核草稿',published:'已发布',saved:'已保存批次',undone:'已撤销批次',history:'历史草稿'};
export function catalogRows(assets:readonly CreationAsset[],drafts:readonly DraftEntry[],banks:readonly {id:string;name:string}[],chapters:readonly Chapter[],remote:CatalogRemote|null):CatalogRow[]{
 const result:CatalogRow[]=assets.map(a=>({key:'candidate:'+a.id,kind:a.mode,state:'candidate',title:a.title,level:a.level,updatedAt:a.updatedAt,source:'local',action:'candidate',id:a.id,detail:'独立候选 · 当前修订的发布状态未核对'}));
 const groups=new Map<string,{words:Set<string>;count:number;selected:number}>();
 for(const entry of drafts){
  const actual=entry.drafts.filter(d=>d.selected||!!d.part.trim()||!!d.meaning.trim()||!!d.example.trim());
  if(!actual.length)continue;
  const group=groups.get(entry.bankId)||{words:new Set<string>(),count:0,selected:0};
  group.words.add(entry.wordId);group.count+=actual.length;group.selected+=actual.filter(d=>d.selected).length;groups.set(entry.bankId,group);
 }
 for(const [id,g] of groups)result.push({key:'bank:'+id,kind:'cards',state:'draft',title:banks.find(b=>b.id===id)?.name||'词库 '+id,level:null,updatedAt:null,source:'local',action:'bank',id,detail:g.words.size+' 个词头 · '+g.count+' 份草稿 · '+g.selected+' 已勾选'});
 for(const c of chapters){
  const append=(revision:NonNullable<Chapter['latest']>,state:CatalogState)=>result.push({key:'chapter:'+c.id+':'+revision.version,kind:'story',state,title:revision.title||c.id,level:c.level,updatedAt:revision.publishedAt||revision.createdAt,source:'database',action:'chapter',id:c.id,version:revision.version,detail:'章节 '+c.id+' · V'+revision.version,reviewKey:revision.id?'story:'+revision.id:undefined});
  if(c.latest)append(c.latest,c.latest.publishedAt?'published':'draft');
  if(c.published&&c.published.version!==c.latest?.version)append(c.published,'published');
 }
 if(remote){
  for(const row of remote.reading)result.push({key:'reading:'+row.documentId,kind:'reading',state:'published',title:row.document.name,level:row.level,updatedAt:row.createdAt,source:'database',action:'reading',id:row.documentId,detail:'已发布阅读文档',reviewKey:'reading:'+row.documentId});
  const seen=new Set<string>();
  for(const row of [...remote.exercises,...remote.publishedExercises]){
   if(seen.has(row.id))continue;seen.add(row.id);
   result.push({key:'exercise:'+row.id,kind:'exercise',state:row.publishedAt?'published':'draft',title:row.title,level:row.level,updatedAt:row.publishedAt||row.createdAt,source:'database',action:'exercise',id:row.id,version:row.version,detail:'数据库版本 V'+row.version,reviewKey:'exercise:'+row.id});
  }
  for(const row of remote.batches)result.push({key:'batch:'+row.id,kind:'cards',state:row.undoneAt?'undone':'saved',title:row.bankName,level:null,updatedAt:row.undoneAt||row.createdAt,source:'database',action:'bank',id:row.bankId,detail:'提交 '+row.submitted+' 条 · 新增 '+row.created+' 条',reviewKey:'batch:'+row.id});
 }
 return result.sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||'')||a.key.localeCompare(b.key));
}
export function filterCatalog(rows:readonly CatalogRow[],filter:{query:string;kind:CatalogKind|'all';state:CatalogState|'all';level:string;queue:boolean}){
 const q=filter.query.trim().toLowerCase();
 return rows.filter(row=>(!filter.queue||row.state==='candidate'||row.state==='draft')&&(filter.kind==='all'||row.kind===filter.kind)&&(filter.state==='all'||row.state===filter.state)&&(!filter.level||row.level===filter.level)&&(!q||[row.title,row.detail,row.id,row.level||''].some(value=>value.toLowerCase().includes(q))));
}

import type {Review,Status,Priority} from '../../model/studio-review-rules';
export function filterReviews(rows:readonly CatalogRow[],meta:Record<string,Review|undefined>,status:Status|'all',priority:Priority|'all',tag:string){
 const q=tag.trim().normalize('NFKC').toLowerCase(),rank={high:0,normal:1,low:2} as const;
 const get=(r:CatalogRow)=>r.reviewKey?meta[r.reviewKey]:undefined;
 return rows.filter(r=>{const m=get(r);if((status!=='all'||priority!=='all'||q)&&!r.reviewKey)return false;return (status==='all'||(m?.status??'pending')===status)&&(priority==='all'||(m?.priority??'normal')===priority)&&(!q||!!m?.tags.some(t=>t.normalize('NFKC').toLowerCase().includes(q)))}).sort((a,b)=>rank[get(a)?.priority??'normal']-rank[get(b)?.priority??'normal']);
}
