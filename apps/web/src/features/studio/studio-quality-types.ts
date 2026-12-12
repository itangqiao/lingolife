export type Domain='words'|'senses'|'examples'|'collocations'|'cefr'|'stories'|'reading'|'training'|'media';
export type Priority='P1'|'P2'|'P3';
export type AuditRow={id:string;title:string;level:string|null;issues:{code:string;detail:string;priority:Priority}[];target:{type:'word'|'dictionary'|'story'|'training'|'reading'|'assets';id:string;extra?:string}};
export type AuditGroup={domain:Domain;status:'ok'|'unavailable';checked:number;flagged:number;returned:number;limited:boolean;scope:string;rows:AuditRow[]};
export type AuditReport={scannedAt:string;groups:AuditGroup[];notice:string};
export const priorityOrder:Record<Priority,number>={P1:1,P2:2,P3:3};
export function rowPriority(row:AuditRow){return row.issues.reduce<Priority>((p,i)=>priorityOrder[i.priority]<priorityOrder[p]?i.priority:p,'P3')}
