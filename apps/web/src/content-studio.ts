export type StudioLevel='A2'|'B1'|'B2';
export type StudioTab='overview'|'search'|'relations'|'coverage'|'usage'|'efficiency'|'health'|'banks'|'cards'|'batch'|'production'|'lifecycle'|'training'|'edit'|'preview'|'dictionary'|'quality'|'assets'|'import'|'assistant'|'catalog'|'contexts'|'readingLab';
export type ChapterStatus='all'|'published'|'draft';
export const studioGroups=[
 {title:'总览',items:[{id:'overview',label:'工作台'},{id:'catalog',label:'资产与审核'},{id:'search',label:'全局搜索'}]},
 {title:'内容资源',items:[{id:'banks',label:'目标词库'},{id:'dictionary',label:'词汇义项'},{id:'contexts',label:'搭配与例句'},{id:'edit',label:'阅读与故事'},{id:'readingLab',label:'分级阅读'},{id:'training',label:'训练内容'},{id:'assets',label:'媒体素材'},{id:'relations',label:'资源关联'}]},
 {title:'生产与审核',items:[{id:'production',label:'生产计划'},{id:'cards',label:'批量建卡'},{id:'assistant',label:'AI 创作助手'},{id:'import',label:'内容导入'},{id:'batch',label:'批量操作'},{id:'lifecycle',label:'版本与发布'},{id:'quality',label:'质量审核'}]},
 {title:'分析与治理',items:[{id:'coverage',label:'等级覆盖'},{id:'usage',label:'内容利用'},{id:'efficiency',label:'生产效率'},{id:'health',label:'资源健康'}]},
] as const satisfies readonly {title:string;items:readonly {id:StudioTab;label:string}[]}[];

export function studioSection(tab:StudioTab):StudioTab{return tab==='preview'?'edit':tab;}
export function studioGroupFor(tab:StudioTab){return studioGroups.find(g=>g.items.some(i=>i.id===studioSection(tab)))??studioGroups[0]}
export function studioPageLabel(tab:StudioTab){return studioGroupFor(tab).items.find(i=>i.id===studioSection(tab))?.label??'工作台'}

export const studioManagementLinks=[
 {route:'banks',label:'目标词库维护',description:'词库导入、词条编辑、词性补齐'},
 {route:'words',label:'个人词条与建卡',description:'进入现有个人词汇及卡片维护工具'},
] as const;
type DraftRevision={title:string;zh:string;version:number;createdAt:string;publishedAt:string|null;reviewWorkflow?:{state:string}|null};
type DraftSource={id:string;level:StudioLevel;latest:DraftRevision|null};
export function isActionableStudioDraft(revision:{publishedAt:string|null;reviewWorkflow?:{state:string}|null}|null|undefined){return !!revision&&!revision.publishedAt&&revision.reviewWorkflow?.state!=='archived'}
export type StudioDraftTask={id:string;level:StudioLevel;title:string;zh:string;version:number;createdAt:string};
export function recentStudioDrafts(chapters:readonly DraftSource[],limit=5):StudioDraftTask[]{
 return chapters.flatMap(c=>c.latest&&isActionableStudioDraft(c.latest)?[{id:c.id,level:c.level,title:c.latest.title,zh:c.latest.zh,version:c.latest.version,createdAt:c.latest.createdAt}]:[])
 .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id)).slice(0,Math.max(0,limit));
}

export type StudioGroupMemory=Partial<Record<(typeof studioGroups)[number]['title'],StudioTab>>;
export function rememberStudioPage(memory:StudioGroupMemory,tab:StudioTab):StudioGroupMemory{const section=studioSection(tab);return {...memory,[studioGroupFor(section).title]:section}}
export function studioGroupDestination(title:string,memory:StudioGroupMemory):StudioTab|undefined{const group=studioGroups.find(g=>g.title===title);if(!group)return undefined;const saved=memory[group.title];return group.items.some(i=>i.id===saved)?saved:group.items[0].id}
