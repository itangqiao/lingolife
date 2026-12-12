export const statuses=['pending','in_review','changes_requested','approved'] as const;
export const priorities=['low','normal','high'] as const;
export const checks=['language','level','accuracy','answers'] as const;
export type Status=typeof statuses[number];
export type Priority=typeof priorities[number];
export type Check=typeof checks[number];
export type Review={status:Status;priority:Priority;tags:string[];checks:Check[];note:string};
export const statusLabels:Record<Status,string>={pending:'待审核',in_review:'审核中',changes_requested:'待修订',approved:'审核通过'};
export const priorityLabels:Record<Priority,string>={low:'低',normal:'普通',high:'高'};
export const checkLabels:Record<Check,string>={language:'语言自然与表达正确',level:'目标等级与学习价值',accuracy:'内容准确与语境依据',answers:'释义、答案或解析正确'};
export const initialReview=():Review=>({status:'pending',priority:'normal',tags:[],checks:[],note:''});
const transitions:Record<Status,readonly Status[]>={pending:['pending','in_review'],in_review:['pending','in_review','changes_requested','approved'],changes_requested:['changes_requested','in_review'],approved:['approved','in_review']};
export const allowedStatuses=(status:Status)=>transitions[status];
export function reviewKey(raw:unknown):string{
 if(typeof raw!=='string'||raw.length>240||!(/^(story|exercise|reading|batch):[^\\s\\u0000-\\u001f\\u007f]+$|^interactive:world-event:.+:\\d+$/u.test(raw)))throw Error('审核对象无效');
 return raw;
}
export function parseReview(raw:unknown,prior:Review):Review{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('审核参数无效');
 const x=raw as Partial<Review>;
 if(!statuses.includes(x.status as Status)||!allowedStatuses(prior.status).includes(x.status as Status))throw Error('审核状态转换无效，请先进入审核中');
 if(!priorities.includes(x.priority as Priority))throw Error('优先级无效');
 if(!Array.isArray(x.tags)||x.tags.length>8||!x.tags.every(t=>typeof t==='string'&&!!t.trim()&&t.trim().length<=24&&!/[\u0000-\u001f\u007f]/u.test(t)))throw Error('最多8个标签，每个1–24字符');
 const tags=[...new Map(x.tags.map(t=>[t.trim().normalize('NFKC').toLowerCase(),t.trim()])).values()];
 if(!Array.isArray(x.checks)||x.checks.some(c=>!checks.includes(c))||new Set(x.checks).size!==x.checks.length)throw Error('质量检查项无效');
 if(typeof x.note!=='string'||x.note.length>2000)throw Error('审核意见最多2000字符');
 const status=x.status as Status,selected=checks.filter(c=>x.checks!.includes(c)),note=x.note.trim();
 if(status==='approved'&&selected.length!==checks.length)throw Error('审核通过前须完成全部检查');
 if(status==='changes_requested'&&!note)throw Error('请填写具体修订意见');
 if(prior.status==='approved'&&status==='in_review'&&selected.length)throw Error('重新审核须清除之前的检查项');
 return {status,priority:x.priority as Priority,tags,checks:selected,note};
}
export function sameReview(a:Review,b:Review){return JSON.stringify([a.status,a.priority,a.tags,a.checks,a.note])===JSON.stringify([b.status,b.priority,b.tags,b.checks,b.note])}
export function reviewUpdate(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('审核请求无效');
 const x=raw as {key?:unknown;expectedVersion?:unknown;review?:unknown};
 if(typeof x.expectedVersion!=='number'||!Number.isSafeInteger(x.expectedVersion)||x.expectedVersion<0||x.expectedVersion>=2147483647)throw Error('审核版本无效');
 return {key:reviewKey(x.key),expectedVersion:x.expectedVersion,review:x.review};
}
