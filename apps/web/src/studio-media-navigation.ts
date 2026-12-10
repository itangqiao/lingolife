export function mediaNavigationDecision(busy:boolean,dirty:boolean):'block'|'confirm'|'allow'{return busy?'block':dirty?'confirm':'allow'}
