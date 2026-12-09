export type StudioLevel='A2'|'B1'|'B2';
export type StudioTab='overview'|'edit'|'preview'|'dictionary'|'quality'|'assets'|'import';
export type ChapterStatus='all'|'published'|'draft';
export const studioGroups=[
 {title:'总览',items:[{id:'overview',label:'工作台'}]},
 {title:'内容资源',items:[{id:'dictionary',label:'词汇义项'},{id:'edit',label:'阅读与故事'},{id:'assets',label:'媒体素材'}]},
 {title:'生产与审核',items:[{id:'import',label:'内容导入'},{id:'quality',label:'质量审核'}]},
] as const satisfies readonly {title:string;items:readonly {id:StudioTab;label:string}[]}[];

export function studioSection(tab:StudioTab):StudioTab{return tab==='preview'?'edit':tab;}
