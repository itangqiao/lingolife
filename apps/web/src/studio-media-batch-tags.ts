export type TagMetadata={tags:readonly string[];note:string;version:number};
export function parseBatchTags(input:string):string[]{
 return [...new Set(input.split(/[,，\n]/).map(t=>t.trim()).filter(Boolean))];
}
export function planMediaTagChange(path:string,metadata:TagMetadata|undefined,action:'add'|'remove',incoming:readonly string[]){
 const old=metadata?.tags??[];
 const tags=action==='add'?[...new Set([...old,...incoming])]:old.filter(t=>!incoming.includes(t));
 const valid=incoming.length<=12&&incoming.every(t=>!!t.trim()&&t.trim()===t&&t.length<=40&&!/[\u0000-\u001f\u007f]/u.test(t))&&tags.length<=12&&tags.every(t=>!!t.trim()&&t.length<=40&&!/[\u0000-\u001f\u007f]/u.test(t));
 return {path,version:metadata?.version??0,note:metadata?.note??'',tags,valid,changed:JSON.stringify(tags)!==JSON.stringify(old)};
}
