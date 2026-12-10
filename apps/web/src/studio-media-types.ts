export type MediaKind='builtin-svg'|'image'|'gif'|'video'|'audio'|'subtitle'|'unknown';
export type MediaRef={chapterId:string|null;revisionId:string|null;version:number|null;title:string;level:string;published:boolean;scene:number|null;role:'cover'|'art'|'media'|'poster'|'reading-illustration';documentId?:string;paragraph?:number;issues:string[]};
export type MediaRow={id:string;kind:MediaKind;locator:string;registered:boolean;bytes:number|null;status:'registered'|'present'|'missing'|'unknown'|'invalid';references:MediaRef[];metadata?:{path:string;tags:string[];note:string;version:number}};
export type MediaCatalog={items:MediaRow[];scanComplete:boolean;referenceComplete:boolean;revisionCount:number;readingCount?:number;unreadable:number;notice:string};
