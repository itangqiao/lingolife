export type TrainingRow={id:string;module:string;level:string|null;kind:string;title:string;prompt:string;options:string[];answer:number|null;reference:string;explanation:string;source:string;groupId:string|null;issues:string[]};
export type TrainingCatalog={modules:{id:string;label:string;source:string;total:number;flagged:number}[];items:TrainingRow[]};
