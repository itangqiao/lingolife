export type UsageDomain='stories'|'reading'|'senses'|'collocations'|'phonetics'|'flow'|'grammar'|'shadowing';
export type UsageTarget={type:'story'|'word'|'training'|'reading';id:string;extra?:string};
export type UsageRow={id:string;title:string;level:string|null;attempts:number;graded:number;wrong:number;lastAt:string|null;target:UsageTarget;current:boolean;identity:string};
export type UsageGroup={domain:UsageDomain;label:string;scope:string;status:'ok'|'unavailable';total:number|null;touched:number|null;attempts:number|null;graded:number|null;wrong:number|null;rows:UsageRow[];limited:boolean};
export type UsageReport={generatedAt:string;window:'7'|'30'|'90'|'all';since:string;groups:UsageGroup[];history:{historical:number;unbound:number}|null;production:{state:string;total:number}[]|null;notice:string};
