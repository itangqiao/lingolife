export function nextTab<T extends string>(key:string,items:readonly T[],current:T):T|undefined{
 const index=items.indexOf(current);
 if(index<0||!items.length)return undefined;
 if(key==='Home')return items[0];
 if(key==='End')return items[items.length-1];
 if(key==='ArrowRight')return items[(index+1)%items.length];
 if(key==='ArrowLeft')return items[(index+items.length-1)%items.length];
 return undefined;
}
export function moveTabFocus<T extends string>(event:KeyboardEvent,items:readonly T[],current:T,id:string):T|undefined{
 if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return undefined;
 const next=nextTab(event.key,items,current);
 if(next===undefined)return undefined;
 event.preventDefault();
 document.getElementById(id+'-tab-'+next)?.focus();
 return next;
}
