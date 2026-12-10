export type ProductionKind='bank'|'quality'|'review'|'coverage'|'recurrence'|'feedback';
export type ProductionState='planned'|'in-progress'|'done'|'deferred';
export type ProductionTarget={type:'bank'|'quality'|'lifecycle'|'edit'|'relations'|'coverage'|'usage';id:string;extra?:string};
export type ProductionSuggestion={id:string;kind:ProductionKind;priority:'P1'|'P2'|'P3';title:string;detail:string;level:string|null;target:ProductionTarget;trackedState?:ProductionState|null};
export type ProductionTask={id:string;snapshot:ProductionSuggestion;state:ProductionState;version:number;note:string;createdAt:string;updatedAt:string;storyOutputs:{revisionId:string;createdAt:string;note:string;revision:{chapterId:string;title:string;version:number;publishedAt:string|null;reviewWorkflow:{state:string}|null}}[]};
export type ProductionPlan={generatedAt:string;suggestions:ProductionSuggestion[];coverage:{source:string;limited:boolean;detail:string}[]};
