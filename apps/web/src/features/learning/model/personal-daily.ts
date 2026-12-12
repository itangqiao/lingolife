export type PersonalTask={kind:'review'|'quiz';limit:number;senseId?:string;bankId?:string|null;mode?:'meaning'|'blank'|'mixed'};
export type DailyTask={done:number;available:number;goal:number;remaining:number};
export type PersonalDaily={date:string;timeZone:string;bankId:string|null;review:DailyTask&{due:number;fresh:number};quiz:DailyTask&{mode:'meaning'|'blank'|'mixed';meaningWrong:number;blankWrong:number};gaps:{wordsWithoutSenses:number;missingExample:number}};
