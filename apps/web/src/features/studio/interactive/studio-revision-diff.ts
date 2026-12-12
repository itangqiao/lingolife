export type RevisionField={field:string;before:string;after:string};
export type DiffEntry={path:string;before:string;after:string;kind:'added'|'removed'|'modified'};
const names:Record<string,string>={title:'英文标题',zh:'中文标题',topic:'主题',scenes:'场景',paragraphs:'段落',art:'插画资源',caption:'插画说明',media:'媒体',src:'文件路径',poster:'封面',alt:'替代文本',type:'类型',targets:'目标词',text:'词汇',meaning:'释义',kind:'用途',forms:'词形',evidence:'义项依据',level:'等级',sense:'义项说明',source:'来源',question:'理解题',options:'选项',correct:'正确答案',prompt:'表达任务',reference:'参考答案',choices:'剧情选择',label:'选项文字',effect:'选择结果',nextOpening:'下一章开头',recalls:'回顾规则',from:'来源章节'};
export function revisionLabel(key:string){return names[key]||key}
const category=(field:string)=>field==='scenes'?'正文与媒体':field==='targets'?'词汇': ['question','options','correct','prompt','reference'].includes(field)?'练习':['choices','recalls'].includes(field)?'剧情':'基本信息';
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)}
function display(v:unknown){return v===undefined?'—':typeof v==='string'?v:JSON.stringify(v,null,2)??'—'}
function equal(a:unknown,b:unknown){return JSON.stringify(a)===JSON.stringify(b)}
function walk(a:unknown,b:unknown,path:string,out:DiffEntry[]){
 if(equal(a,b))return;
 if(Array.isArray(a)&&Array.isArray(b)){for(let i=0;i<Math.max(a.length,b.length);i++)walk(a[i],b[i],path+' '+(i+1),out);return}
 if(record(a)&&record(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],path+' / '+revisionLabel(k),out);return}
 out.push({path,before:display(a),after:display(b),kind:a===undefined?'added':b===undefined?'removed':'modified'})
}
export function revisionDiff(fields:readonly RevisionField[]){return fields.map(c=>{const entries:DiffEntry[]=[];try{walk(JSON.parse(c.before),JSON.parse(c.after),revisionLabel(c.field),entries)}catch{walk(c.before,c.after,revisionLabel(c.field),entries)}return {...c,category:category(c.field),label:revisionLabel(c.field),entries}})}
