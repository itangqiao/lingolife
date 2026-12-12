export const formationKinds=['prefix','suffix'] as const;
export type FormationKind=typeof formationKinds[number];
type Seed=[string,string,FormationKind,string,string,string,string,string,string,string,string,string,string,string[]];
const seeds:Seed[]=[
  [
    "ment",
    "-ment",
    "suffix",
    "verb",
    "noun",
    "常把动作或变化表达为过程、结果或状态。",
    "develop",
    "development",
    "develop + ment",
    "development 保留 develop 的拼写，再加 -ment。",
    "The development of the system took six months.",
    "development",
    "系统开发历时六个月。",
    [
      "development",
      "developer",
      "developing"
    ]
  ],
  [
    "er",
    "-er",
    "suffix",
    "verb",
    "noun",
    "可表示执行某动作的人；同一后缀也有其他用途。",
    "develop",
    "developer",
    "develop + er",
    "developer 表示从事开发的人，保留词基拼写。",
    "The software developer fixed the issue.",
    "developer",
    "软件开发人员解决了问题。",
    [
      "developer",
      "development",
      "developed"
    ]
  ],
  [
    "ion",
    "-ion / -ation",
    "suffix",
    "verb",
    "noun",
    "部分动词形成表示行为或过程的名词，词尾经常变化。",
    "educate",
    "education",
    "educate → education",
    "去掉词尾 e，再接 -ion；这里保留 t，形成 -tion。",
    "Education can improve people's opportunities.",
    "Education",
    "教育可以改善人们的机会。",
    [
      "Education",
      "Educational",
      "Educator"
    ]
  ],
  [
    "ive",
    "-ive",
    "suffix",
    "verb",
    "adjective",
    "某些动词形成表示性质或倾向的形容词。",
    "respond",
    "responsive",
    "respond → responsive",
    "respond 的派生形式涉及词基拼写变化；把 responsive 当作已存在的完整词学习。",
    "The team is responsive to feedback.",
    "responsive",
    "团队积极响应反馈。",
    [
      "responsive",
      "response",
      "respond"
    ]
  ],
  [
    "al",
    "-al",
    "suffix",
    "noun",
    "adjective",
    "常用于形成表示与某事物有关的形容词。",
    "education",
    "educational",
    "education + al",
    "名词 education 加 -al，构成形容词。",
    "The library offers educational resources.",
    "educational",
    "图书馆提供教育资源。",
    [
      "educational",
      "education",
      "educate"
    ]
  ],
  [
    "un",
    "un-",
    "prefix",
    "adjective",
    "adjective",
    "常表达否定、相反或缺少某种状态。",
    "happy",
    "unhappy",
    "un + happy",
    "前缀 un- 表示不开心；它也有其他构词用途。",
    "She was unhappy with the result.",
    "unhappy",
    "她对结果不满意。",
    [
      "unhappy",
      "happiness",
      "happily"
    ]
  ],
  [
    "re",
    "re-",
    "prefix",
    "verb",
    "verb",
    "常表示再次做某事，具体意义取决于词汇。",
    "write",
    "rewrite",
    "re + write",
    "rewrite 表示重新写作或改写。",
    "We need to rewrite the introduction.",
    "rewrite",
    "我们需要重写引言。",
    [
      "rewrite",
      "writer",
      "writing"
    ]
  ],
  [
    "mis",
    "mis-",
    "prefix",
    "verb",
    "verb",
    "常表示错误地或不恰当地做某事。",
    "understand",
    "misunderstand",
    "mis + understand",
    "misunderstand 表示误解。",
    "People sometimes misunderstand the instructions.",
    "misunderstand",
    "人们有时会误解说明。",
    [
      "misunderstand",
      "understanding",
      "understood"
    ]
  ],
  [
    "able",
    "-able",
    "suffix",
    "verb",
    "adjective",
    "常表示能够被做、适合做或具有某种可能性。",
    "read",
    "readable",
    "read + able",
    "readable 可表示易读或能够阅读。",
    "Please use a readable font.",
    "readable",
    "请使用易读的字体。",
    [
      "readable",
      "reader",
      "reading"
    ]
  ],
  [
    "ness",
    "-ness",
    "suffix",
    "adjective",
    "noun",
    "常把形容词表示的性质转换为名词。",
    "happy",
    "happiness",
    "happy → happiness",
    "happy 以辅音字母加 y 结尾，变 y 为 i，再加 -ness。",
    "Money alone cannot guarantee happiness.",
    "happiness",
    "单靠金钱无法保证幸福。",
    [
      "happiness",
      "happy",
      "happily"
    ]
  ],
  [
    "ly",
    "-ly",
    "suffix",
    "adjective",
    "adverb",
    "许多形容词加 -ly 构成描述方式的副词；存在例外。",
    "careful",
    "carefully",
    "careful + ly",
    "careful 保留原拼写并添加 -ly。",
    "She checked the figures carefully.",
    "carefully",
    "她仔细核对了数字。",
    [
      "carefully",
      "careful",
      "care"
    ]
  ],
  [
    "ful",
    "-ful",
    "suffix",
    "noun",
    "adjective",
    "常表示具有某种性质或含有某事物。",
    "help",
    "helpful",
    "help + ful",
    "helpful 表示有帮助的。",
    "The guide provides helpful advice.",
    "helpful",
    "指南提供了有用的建议。",
    [
      "helpful",
      "help",
      "helpfully"
    ]
  ],
  [
    "less",
    "-less",
    "suffix",
    "noun",
    "adjective",
    "常表示没有、缺乏某事物。",
    "care",
    "careless",
    "care + less",
    "careless 指粗心的、缺乏谨慎的。",
    "A careless mistake delayed the project.",
    "careless",
    "一个粗心的错误拖延了项目。",
    [
      "careless",
      "carefully",
      "care"
    ]
  ],
  [
    "ity",
    "-ity",
    "suffix",
    "adjective",
    "noun",
    "常表示性质或状态，可能伴随词基拼写变化。",
    "active",
    "activity",
    "active → activity",
    "active 去掉词尾 e，再接 -ity。",
    "Physical activity supports good health.",
    "activity",
    "体育活动有益健康。",
    [
      "activity",
      "active",
      "actively"
    ]
  ],
  [
    "dis",
    "dis-",
    "prefix",
    "verb",
    "verb",
    "部分动词用 dis- 表示否定或相反的动作。",
    "agree",
    "disagree",
    "dis + agree",
    "disagree 表示意见不一致。",
    "I disagree with that conclusion.",
    "disagree",
    "我不同意那个结论。",
    [
      "disagree",
      "agreement",
      "agree"
    ]
  ]
];
export const formationLessons=seeds.map(([key,affix,kind,from,to,rule,base,derived,breakdown,note,example,target,translation,choices])=>({id:'formation-v1-'+key,affix,kind,from,to,rule,base,derived,breakdown,note,example,target,translation,choices}));
export function formationQuestion(lesson:typeof formationLessons[number]){
 const start=lesson.example.indexOf(lesson.target);
 if(start<0||lesson.example.indexOf(lesson.target,start+lesson.target.length)>=0||lesson.choices.length!==3||new Set(lesson.choices).size!==3)return null;
 const answerText=lesson.choices.find(x=>x.toLowerCase()===lesson.derived.toLowerCase());if(!answerText)return null;
 const options=lesson.choices.filter(x=>x!==answerText);
 const answer=[...lesson.id].reduce((sum,c)=>sum+c.charCodeAt(0),0)%3;
 options.splice(answer,0,answerText);
 return {id:lesson.id,kind:lesson.kind,prompt:lesson.example.slice(0,start)+'____'+lesson.example.slice(start+lesson.target.length),options,answer,base:lesson.base,to:lesson.to};
}
export function rankFormation<T extends {id:string}>(items:readonly T[],recent:readonly {questionId:string;correct:boolean}[]){
 const latest=new Map<string,boolean>();for(const row of recent)if(!latest.has(row.questionId))latest.set(row.questionId,row.correct);
 const rank=(id:string)=>latest.get(id)===false?0:latest.has(id)?2:1;
 return [...items].sort((a,b)=>rank(a.id)-rank(b.id));
}
