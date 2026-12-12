export type Mastery = 'NEW' | 'PASSIVE' | 'LEARNING' | 'ACTIVE';
export type Word = { id:string; text:string; meaning:string; example:string; part:string; phonetic:string; mastery:Mastery };
export type Bank = { id:string; name:string; words:Word[] };
