export type BackupRow={path:string;tags:string[];note:string};
export type MediaBackup={format:'lingolife-media-metadata';version:1;items:BackupRow[]};
export function makeMediaBackup(items:BackupRow[]):MediaBackup{return {format:'lingolife-media-metadata',version:1,items:items.map(r=>({path:r.path,tags:[...r.tags],note:r.note}))}}
export function splitMediaBackup(items:BackupRow[]):MediaBackup[]{const out:MediaBackup[]=[];for(let i=0;i<items.length;i+=40)out.push(makeMediaBackup(items.slice(i,i+40)));return out}
export function readMediaBackup(raw:unknown):MediaBackup[]{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('备份格式无效');
 const v=raw as Record<string,unknown>;
 let rows:unknown;
 if(v.format==='lingolife-media-metadata'&&v.version===1)rows=v.items;
 else if(v.format==='lingolife-database-backup'&&v.version===1&&v.data&&typeof v.data==='object')rows=(v.data as Record<string,unknown>).studioMediaMetadata;
 else throw Error('不支持的备份格式或版本');
 if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw Error('备份须包含1至10000项素材记录');
 const paths=new Set<string>();
 const items=rows.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('素材记录无效');
  const r=row as Record<string,unknown>;
  if(typeof r.path!=='string'||r.path.length>300||!r.path.startsWith('/media/story/')||paths.has(r.path)||!Array.isArray(r.tags)||r.tags.length>12||r.tags.some(t=>typeof t!=='string'||!t.trim()||t.trim().length>40||/[\u0000-\u001f\u007f]/u.test(t))||typeof r.note!=='string'||r.note.length>500)throw Error('素材记录字段无效或路径重复');
  paths.add(r.path);return {path:r.path,tags:[...new Set((r.tags as string[]).map(t=>t.trim()))],note:r.note.trim()};
 });
 return splitMediaBackup(items);
}
