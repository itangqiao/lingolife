export type HealthCategory='reference'|'coverage'|'duplicate'|'history'|'usage';
export type HealthTarget={type:'word'|'dictionary'|'bank'|'story'|'reading'|'assets';id:string;extra?:string};
export type HealthRule={id:string;label:string;category:HealthCategory;priority:'P1'|'P2'|'P3';scope:string;action:string};
export type HealthOverview={generatedAt:string;rules:(HealthRule&{status:'ok'|'unavailable';total:number|null})[];notice:string};
export type HealthDetail={rule:HealthRule;total:number;page:number;size:number;rows:{id:string;title:string;detail:string;target:HealthTarget}[]};
