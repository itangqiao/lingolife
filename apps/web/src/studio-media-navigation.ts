export function mediaNavigationDecision(busy:boolean,dirty:boolean):'block'|'confirm'|'allow'{return busy?'block':dirty?'confirm':'allow'}

export type MediaBrowseState={query:string;kind:string;filter:string;selected:string;page:number;view:'grid'|'list';source:'all'|'story'|'reading'|'shared'|'none';folder:string;level:string;usage:string;tag:string;advanced:boolean};
export const defaultMediaBrowseState=():MediaBrowseState=>({query:'',kind:'',filter:'',selected:'',page:1,view:'grid',source:'all',folder:'',level:'',usage:'',tag:'',advanced:false});
export function restoreMediaPosition(ids:readonly string[],state:Pick<MediaBrowseState,'page'|'selected'>,pageSize=40){const index=ids.indexOf(state.selected);const page=index>=0?Math.floor(index/pageSize)+1:Math.max(1,Math.min(Math.ceil(ids.length/pageSize)||1,Number.isFinite(state.page)?Math.floor(state.page):1));return {page,selected:index>=0?state.selected:ids[(page-1)*pageSize]??''}}
