// Deliberately curated surface forms, avoiding unrestricted stemming.
export const forms:Record<string,readonly string[]>={
 address:['addresses'],ticket:['tickets'],rent:['rents'],includes:['include','included','including'],manager:['managers'],'looking for':['look for','looked for','looks for'],customer:['customers'],order:['orders','ordered','ordering'],share:['shares','shared','sharing'],cost:['costs'],bill:['bills'],details:['detail'],'move in':['moved in','moving in','moves in'],repeat:['repeats','repeated','repeating'],mistakes:['mistake'],break:['breaks'],repair:['repairs','repaired','repairing'],join:['joins','joined','joining'],save:['saves','saved','saving'],spend:['spends','spent','spending'],lesson:['lessons'],describe:['describes','described','describing'],course:['courses'],improve:['improves','improved','improving'],plan:['plans','planned','planning'],form:['forms'],classmate:['classmates'],notebook:['notebooks'],street:['streets'],learn:['learns','learned','learnt','learning'],asks:['ask','asked','asking'],notice:['notices'],route:['routes'],continue:['continues','continued','continuing'],invite:['invites','invited','inviting'],project:['projects'],contact:['contacts'],services:['service'],schedule:['schedules'],experience:['experiences'],prepare:['prepares','prepared','preparing'],routes:['route'],appointment:['appointments'],opinions:['opinion'],suggestions:['suggestion'],solution:['solutions'],opportunity:['opportunities'],priorities:['priority'],contract:['contracts'],proposal:['proposals'],measure:['measures','measured','measuring'],limits:['limit'],assume:['assumes','assumed','assuming'],agreement:['agreements'],requirement:['requirements'],trial:['trials'],approve:['approves','approved','approving'],tasks:['task'],promises:['promise'],apply:['applies','applied','applying'],interview:['interviews'],candidate:['candidates'],salary:['salaries'],commitment:['commitments'],conditions:['condition']
};
export const normalizeStoryTerm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
export function storyForms(term:string):string[]{
 const key=normalizeStoryTerm(term);
 return [...new Set([key,...(Object.prototype.hasOwnProperty.call(forms,key)?forms[key]:[])])];
}
export function storyBankCandidates(term:string):string[]{
 const key=normalizeStoryTerm(term);
 return [...new Set([...storyForms(key),...Object.entries(forms).filter(([,f])=>f.includes(key)).map(([root])=>root)])];
}
export function storyTermMatch(text:string,term:string,match:(text:string,word:string)=>boolean){
 return storyForms(term).some(form=>match(text,form));
}
