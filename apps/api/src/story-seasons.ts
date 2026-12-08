import type { PublishedLevel } from './story-content';
export const publishedLevels=['A2','B1','B2'] as const;
export const levelRules:Record<PublishedLevel,{minWords:number;maxWords:number;minTargets:number;maxTargets:number;focus:[number,number,number];rate:number}>={
 A2:{minWords:250,maxWords:450,minTargets:5,maxTargets:8,focus:[3,5,6],rate:.83},
 B1:{minWords:450,maxWords:750,minTargets:8,maxTargets:12,focus:[5,8,10],rate:.92},
 B2:{minWords:750,maxWords:1200,minTargets:10,maxTargets:15,focus:[7,10,12],rate:1}
};
export function isPublishedLevel(level:unknown):level is PublishedLevel{return typeof level==='string'&&publishedLevels.some(l=>l===level)}
