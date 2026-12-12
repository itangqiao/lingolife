export type SenseProgress={status:'unassessed'|'looked-up'|'understood'|'recalled'|'needs-review'|'mixed';contexts:number;lookups:number;understood:number;known:number;missed:number};
export const senseLabels={unassessed:'义项待评估','looked-up':'已查阅义项',understood:'自评理解',recalled:'自评回忆成功','needs-review':'义项待复现',mixed:'不同语境反馈不一致'} as const;
export type SenseQueue={total:number;items:{senseId:string;text:string;meaning:string;cefr:string|null;progress:SenseProgress}[];notice:string};
