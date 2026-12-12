import {matchedRule,type Evidence} from './error-drill';
type Variant=[string,string[],number,string];
type Seed=[string,string,string,Variant,Variant];
const seeds:Seed[]=[
  [
    "third-person-go",
    "主谓一致：一般现在时",
    "第三人称单数主语使用 goes。",
    [
      "Every Friday, my sister ____ to the market.",
      [
        "goes",
        "go",
        "going"
      ],
      0,
      "my sister 是第三人称单数，使用 goes。"
    ],
    [
      "Our teacher ____ to the library after lunch every day.",
      [
        "go",
        "going",
        "goes"
      ],
      2,
      "一般现在时习惯动作，our teacher 对应 goes。"
    ]
  ],
  [
    "depend-on",
    "动词搭配：depend on",
    "depend on + 名词或从句。",
    [
      "Our plans depend ____ the weather forecast.",
      [
        "of",
        "on",
        "from"
      ],
      1,
      "depend on 表示取决于。"
    ],
    [
      "The result will depend ____ how much time we have.",
      [
        "on",
        "from",
        "of"
      ],
      0,
      "depend on 后也可接 how 引导的从句。"
    ]
  ],
  [
    "interested-in",
    "形容词搭配：interested in",
    "be interested in + 名词或动名词。",
    [
      "Are you interested ____ local history?",
      [
        "on",
        "at",
        "in"
      ],
      2,
      "interested in local history 表示对当地历史感兴趣。"
    ],
    [
      "He's interested ____ learning to cook.",
      [
        "in",
        "at",
        "on"
      ],
      0,
      "in 后接动名词 learning。"
    ]
  ],
  [
    "information-count",
    "不可数名词：information",
    "information 常用不可数形式。",
    [
      "We need ____ before making a decision.",
      [
        "more informations",
        "more information",
        "an information"
      ],
      1,
      "information 通常不可数，more information 自然。"
    ],
    [
      "The website provides ____ about bus routes.",
      [
        "an useful information",
        "useful informations",
        "useful information"
      ],
      2,
      "useful information 中 information 不加复数或不定冠词。"
    ]
  ],
  [
    "advice-count",
    "不可数名词：advice",
    "advice 常用不可数形式，a piece of advice 表示一条建议。",
    [
      "My coach gave me ____ about preparing for the race.",
      [
        "some advice",
        "some advices",
        "an advice"
      ],
      0,
      "some advice 表示一些建议。"
    ],
    [
      "Let me give you ____ before you start.",
      [
        "an advice",
        "a piece of advice",
        "one advice"
      ],
      1,
      "a piece of advice 可表示一条建议。"
    ]
  ],
  [
    "receive-spelling",
    "拼写：receive",
    "receive 的字母顺序为 r-e-c-e-i-v-e。",
    [
      "Did you ____ my message yesterday?",
      [
        "receive",
        "recieve"
      ],
      0,
      "receive 的正确拼写。"
    ],
    [
      "All participants will ____ a certificate.",
      [
        "recieve",
        "receive"
      ],
      1,
      "receive 的正确拼写。"
    ]
  ],
  [
    "definitely-spelling",
    "拼写：definitely",
    "definitely 由 definite 加 -ly 构成。",
    [
      "I'd ____ recommend this book.",
      [
        "definately",
        "definitely",
        "definetly"
      ],
      1,
      "definitely 的正确拼写。"
    ],
    [
      "We will ____ visit again next year.",
      [
        "definetly",
        "definately",
        "definitely"
      ],
      2,
      "definitely 的正确拼写。"
    ]
  ],
  [
    "can-affect",
    "动词与名词：affect / effect",
    "affect 作影响义动词时直接接宾语。",
    [
      "A lack of exercise can ____ your energy levels.",
      [
        "effect on",
        "affect",
        "affect on"
      ],
      1,
      "can 后接动词原形，affect 直接接宾语。"
    ],
    [
      "Changes in temperature can ____ the growth of plants.",
      [
        "affect",
        "effect on",
        "affect on"
      ],
      0,
      "affect 作及物动词表示影响。"
    ]
  ]
];
export const knowledgeTopics=seeds.map(([id,title,rule,...variants])=>({id,title,rule,questions:variants.map(([prompt,options,answer,explanation],i)=>({questionId:'error-retention-v1-'+id+'-'+(i+1),stage:i+1,prompt,options,answer,explanation,example:prompt.replace('____',options[answer])}))}));
type First={questionId:string;correct:boolean|null;answeredAt:Date|null};
export type Retention={stage:number;correct:boolean|null;answeredAt:Date|null};
const day=86400000;
export function retentionPlan(first:First|undefined,rows:readonly Retention[],now:Date){
 if(!first?.answeredAt||first.correct===null)return {status:'locked',stage:1,dueAt:null};
 const stage1=rows.find(r=>r.stage===1),stage2=rows.find(r=>r.stage===2);
 if(stage2?.answeredAt)return {status:'finished',stage:2,dueAt:null};
 const stage=stage1?.answeredAt?2:1;
 const dueAt=new Date(stage===1?first.answeredAt.getTime()+day:stage1!.answeredAt!.getTime()+(stage1!.correct?7:1)*day);
 const pending=rows.find(r=>r.stage===stage&&!r.answeredAt);
 return {status:pending?'pending':dueAt<=now?'due':'scheduled',stage,dueAt};
}
export function knowledgeEvidence(rows:readonly Evidence[]){
 const groups=new Map<string,{issues:Evidence[];attempts:Set<string>}>();
 let unmatched=0;
 for(const issue of rows){
  if(issue.status!=='accepted')continue;
  const rule=matchedRule(issue);
  if(!rule){unmatched++;continue}
  const g=groups.get(rule.id)||{issues:[],attempts:new Set<string>()};g.issues.push(issue);g.attempts.add(issue.diagnostic.attemptId);groups.set(rule.id,g);
 }
 return {groups,unmatched};
}
export function initialQuestionId(topicId:string){return 'error-transfer-v1-'+topicId}
export function publicRetention<T extends {id:string;topicId:string;stage:number;prompt:string;options:string[]}>(row:T){const {id,topicId,stage,prompt,options}=row;return {id,topicId,stage,prompt,options}}
