import type {MediaRow,MediaRef} from './studio-media-types.ts';
type Source='all'|'story'|'reading'|'shared'|'none';
type Metadata=MediaRow['metadata'];
const readingRoles=new Set<MediaRef['role']>(['reading-illustration','series-character','series-scene','series-style']);
export function mediaHasIssues(row:MediaRow){return row.status==='missing'||row.status==='invalid'||row.references.some(r=>r.issues.length>0)}
export function buildMediaSearchIndex(rows:readonly MediaRow[],metadataFor:(row:MediaRow)=>Metadata,roles:Record<MediaRef['role'],string>){
 return rows.map(row=>{const metadata=metadataFor(row),reading=row.references.some(r=>readingRoles.has(r.role)),story=row.references.some(r=>!readingRoles.has(r.role));
 return {row,reading,story,folder:row.locator.startsWith('/media/story/')?row.locator.slice('/media/story/'.length).split('/').slice(0,-1).join('/')||'根目录':'',tags:new Set(metadata?.tags??[]),issues:mediaHasIssues(row),text:[row.locator,row.id,...(metadata?.tags??[]),metadata?.note,...row.references.map(r=>[r.title,r.chapterId,r.documentId,r.level,roles[r.role]].join(' '))].join(' ').toLowerCase()}})
}
type Entry=ReturnType<typeof buildMediaSearchIndex>[number];
type Filters={query:string;source:Source;folder:string;level:string;usage:string;tag:string;kind:string;filter:string};
function matchesSource(e:Entry,source:Source){return source==='all'||(source==='story'?e.story:source==='reading'?e.reading:source==='shared'?e.story&&e.reading:!e.row.references.length)}
export function mediaSourceCounts(index:readonly Entry[]){const counts:Record<Source,number>={all:index.length,story:0,reading:0,shared:0,none:0};for(const e of index){if(e.story)counts.story++;if(e.reading)counts.reading++;if(e.story&&e.reading)counts.shared++;if(!e.row.references.length)counts.none++}return counts}
export function filterMediaSearchIndex(index:readonly Entry[],f:Filters){const query=f.query.trim().toLowerCase();return index.filter(e=>matchesSource(e,f.source)&&(!f.folder||e.folder===f.folder)&&((!f.level&&!f.usage)||e.row.references.some(r=>(!f.level||r.level===f.level)&&(!f.usage||r.role===f.usage)))&&(!f.tag||e.tags.has(f.tag))&&(!f.kind||e.row.kind===f.kind)&&(!f.filter||(f.filter==='issues'?e.issues:f.filter==='unreferenced'?!e.row.references.length:e.row.references.length>0))&&e.text.includes(query)).map(e=>e.row)}
