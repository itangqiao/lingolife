export type StudioLevel='A2'|'B1'|'B2';
export type StudioTab='overview'|'search'|'relations'|'coverage'|'usage'|'efficiency'|'health'|'banks'|'cards'|'batch'|'production'|'lifecycle'|'training'|'edit'|'preview'|'dictionary'|'quality'|'assets'|'import'|'assistant';
export type ChapterStatus='all'|'published'|'draft';
export const studioGroups=[
 {title:'总览',items:[{id:'overview',label:'工作台'},{id:'search',label:'全局搜索'},{id:'relations',label:'资源关联'},{id:'coverage',label:'等级覆盖'},{id:'usage',label:'内容利用'},{id:'efficiency',label:'生产效率'},{id:'health',label:'资源健康'}]},
 {title:'内容资源',items:[{id:'banks',label:'目标词库'},{id:'dictionary',label:'词汇义项'},{id:'edit',label:'阅读与故事'},{id:'training',label:'训练内容'},{id:'assets',label:'媒体素材'}]},
 {title:'生产与审核',items:[{id:'cards',label:'批量建卡'},{id:'batch',label:'批量操作'},{id:'production',label:'生产计划'},{id:'lifecycle',label:'版本与发布'},{id:'assistant',label:'AI 创作助手'},{id:'import',label:'内容导入'},{id:'quality',label:'质量审核'}]},
] as const satisfies readonly {title:string;items:readonly {id:StudioTab;label:string}[]}[];

export function studioSection(tab:StudioTab):StudioTab{return tab==='preview'?'edit':tab;}

export const studioManagementLinks=[
 {route:'banks',label:'目标词库维护',description:'词库导入、词条编辑、词性补齐'},
 {route:'words',label:'个人词条与建卡',description:'进入现有个人词汇及卡片维护工具'},
] as const;
type DraftSource={id:string;level:StudioLevel;latest:{title:string;zh:string;version:number;createdAt:string;publishedAt:string|null}|null};
export type StudioDraftTask={id:string;level:StudioLevel;title:string;zh:string;version:number;createdAt:string};
export function recentStudioDrafts(chapters:readonly DraftSource[],limit=5):StudioDraftTask[]{
 return chapters.flatMap(c=>c.latest&&!c.latest.publishedAt?[{id:c.id,level:c.level,title:c.latest.title,zh:c.latest.zh,version:c.latest.version,createdAt:c.latest.createdAt}]:[])
 .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id)).slice(0,Math.max(0,limit));
}
