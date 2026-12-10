export function parseMediaMetadata(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('素材元数据格式无效');
 const v=raw as Record<string,unknown>;
 if(typeof v.path!=='string'||v.path.length>300||typeof v.version!=='number'||!Number.isSafeInteger(v.version)||v.version<0||v.version>=2147483647||!Array.isArray(v.tags)||v.tags.length>12||typeof v.note!=='string'||v.note.length>500)throw Error('素材元数据字段无效');
 const tags:string[]=[];
 for(const t of v.tags){if(typeof t!=='string'||!t.trim()||t.trim().length>40||/[\u0000-\u001f\u007f]/u.test(t))throw Error('标签格式无效');const tag=t.trim();if(!tags.includes(tag))tags.push(tag)}
 return {path:v.path,version:v.version,tags,note:v.note.trim()};
}

export function parseMediaBatch(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('批次格式无效');
 const v=raw as Record<string,unknown>;
 if(typeof v.label!=='string'||!v.label.trim()||v.label.length>120||!Array.isArray(v.items)||!v.items.length||v.items.length>40)throw Error('批次须包含1至40项及有效名称');
 const items=v.items.map(parseMediaMetadata);
 if(new Set(items.map(i=>i.path)).size!==items.length)throw Error('批次素材路径重复');
 return {label:v.label.trim(),items:items.sort((a,b)=>a.path.localeCompare(b.path))};
}

export function parseMediaBackup(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('备份格式无效');
 const v=raw as Record<string,unknown>;
 if(v.format!=='lingolife-media-metadata'||v.version!==1||!Array.isArray(v.items)||v.items.length<1||v.items.length>40)throw Error('素材备份版本无效或超出1至40项限制');
 const items=v.items.map(item=>{if(!item||typeof item!=='object'||Array.isArray(item))throw Error('备份记录无效');return parseMediaMetadata({...item,version:0})});
 if(new Set(items.map(i=>i.path)).size!==items.length)throw Error('备份素材路径重复');
 return items;
}
