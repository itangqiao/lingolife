import {grammarFor} from './spiral-grammar';
type NodeSeed=[string,string|null,number,number,string,string];
type QuestionSeed=[string,string[],number,string];
type Seed=[string,string,string,string|null,string,string,string,string[],NodeSeed[],QuestionSeed[],string[]];
const seeds:Seed[]=[
  [
    "time-order",
    "A2",
    "先找主干，再读时间从句",
    "a2:spiral-cafe:02:v1",
    "Anna needs to change the order before the kitchen starts cooking.",
    "安娜需要在厨房开始烹饪之前修改订单。",
    "Anna needs to change the order.",
    [
      "Anna ",
      "needs ",
      "to change the order ",
      "before ",
      "the kitchen ",
      "starts cooking."
    ],
    [
      [
        "main",
        null,
        0,
        3,
        "主句",
        "Anna needs to change the order 表达主要事件。"
      ],
      [
        "subject",
        "main",
        0,
        1,
        "主语",
        "Anna 是主句主语。"
      ],
      [
        "verb",
        "main",
        1,
        2,
        "谓语核心",
        "needs 是限定动词。"
      ],
      [
        "complement",
        "main",
        2,
        3,
        "不定式补足语",
        "to change the order 是 needs 的补足语。"
      ],
      [
        "time",
        null,
        3,
        6,
        "时间状语从句",
        "before 说明修改订单需要在何时发生。"
      ],
      [
        "subsubject",
        "time",
        4,
        5,
        "从句主语",
        "the kitchen 是从句主语。"
      ],
      [
        "subverb",
        "time",
        5,
        6,
        "从句谓语",
        "starts cooking 表示开始烹饪。"
      ]
    ],
    [
      [
        "哪部分表达主句的主要事件？",
        [
          "Anna needs to change the order",
          "the kitchen starts cooking",
          "before the kitchen"
        ],
        0,
        "时间从句补充主要事件的时间。"
      ],
      [
        "before 从句说明什么？",
        [
          "修改订单的原因",
          "修改订单的时间界限",
          "订单的内容"
        ],
        1,
        "before 表示在某个事件之前。"
      ]
    ],
    [
      "a2-time"
    ]
  ],
  [
    "suggestion",
    "B1",
    "动名词补足语与时间修饰",
    "b1:spiral-cafe:03:v1",
    "Anna suggests collecting more information before making a final decision.",
    "安娜建议在作出最终决定之前收集更多信息。",
    "Anna suggests collecting more information.",
    [
      "Anna ",
      "suggests ",
      "collecting more information ",
      "before making a final decision."
    ],
    [
      [
        "main",
        null,
        0,
        4,
        "主句",
        "整个句子表达一项建议。"
      ],
      [
        "subject",
        "main",
        0,
        1,
        "主语",
        "Anna 提出建议。"
      ],
      [
        "verb",
        "main",
        1,
        2,
        "谓语核心",
        "suggests 表示建议。"
      ],
      [
        "object",
        "main",
        2,
        4,
        "动名词补足语",
        "collecting more information before making a final decision 是建议的具体内容。"
      ],
      [
        "action",
        "object",
        2,
        3,
        "核心动作",
        "collecting more information 是建议采取的行动。"
      ],
      [
        "time",
        "object",
        3,
        4,
        "时间修饰",
        "before making a final decision 表达行动的时间顺序。"
      ]
    ],
    [
      [
        "Anna 建议采取什么行动？",
        [
          "立刻作出决定",
          "收集更多信息",
          "取消调查"
        ],
        1,
        "collecting more information 是建议的核心行动。"
      ],
      [
        "哪一个词是主句的限定动词？",
        [
          "making",
          "collecting",
          "suggests"
        ],
        2,
        "suggests 随主语 Anna 作第三人称单数变化。"
      ]
    ],
    [
      "b1-gerund"
    ]
  ],
  [
    "relative-train",
    "B1",
    "关系从句修饰名词",
    null,
    "The woman who helped me at the station works for a local charity.",
    "在车站帮助我的那位女士在一家当地慈善机构工作。",
    "The woman works for a local charity.",
    [
      "The woman ",
      "who helped me at the station ",
      "works ",
      "for a local charity."
    ],
    [
      [
        "subject",
        null,
        0,
        2,
        "主语名词短语",
        "主语包含 woman 和限定性关系从句。"
      ],
      [
        "head",
        "subject",
        0,
        1,
        "中心名词",
        "The woman 是被修饰的名词短语核心。"
      ],
      [
        "relative",
        "subject",
        1,
        2,
        "关系从句",
        "who helped me at the station 修饰 woman。"
      ],
      [
        "verb",
        null,
        2,
        3,
        "主句谓语",
        "works 是主句限定动词。"
      ],
      [
        "pp",
        null,
        3,
        4,
        "介词短语",
        "for a local charity 补充工作对象。"
      ]
    ],
    [
      [
        "哪一个动词是主句的谓语核心？",
        [
          "helped",
          "works",
          "station"
        ],
        1,
        "helped 属于关系从句；works 是主句限定动词。"
      ],
      [
        "who helped me at the station 修饰哪个名词？",
        [
          "charity",
          "station",
          "woman"
        ],
        2,
        "who 从句限定 woman 的身份。"
      ]
    ],
    [
      "b2-relative"
    ]
  ],
  [
    "modal-parallel",
    "B2",
    "并列主句与过去推测",
    "b2:spiral-cafe:04:v1",
    "These conditions may have contributed to the favourable results, and the benefits may vary considerably across locations.",
    "这些条件可能促成了有利的结果，而收益可能因地点而存在显著差异。",
    "These conditions may have contributed to the favourable results, and the benefits may vary considerably across locations.",
    [
      "These conditions ",
      "may have contributed ",
      "to the favourable results, ",
      "and ",
      "the benefits ",
      "may vary ",
      "considerably across locations."
    ],
    [
      [
        "first",
        null,
        0,
        3,
        "第一并列分句",
        "第一分句对已发生的结果提出可能解释。"
      ],
      [
        "s1",
        "first",
        0,
        1,
        "主语",
        "These conditions 是第一分句主语。"
      ],
      [
        "v1",
        "first",
        1,
        2,
        "情态完成式",
        "may have contributed 表示对过去的可能性判断。"
      ],
      [
        "p1",
        "first",
        2,
        3,
        "介词补足语",
        "contribute to 接结果。"
      ],
      [
        "conj",
        null,
        3,
        4,
        "并列连词",
        "and 连接两个分句。"
      ],
      [
        "second",
        null,
        4,
        7,
        "第二并列分句",
        "第二分句描述收益可能存在的差异。"
      ],
      [
        "s2",
        "second",
        4,
        5,
        "主语",
        "the benefits 是第二分句主语。"
      ],
      [
        "v2",
        "second",
        5,
        6,
        "情态动词结构",
        "may vary 表示可能变化。"
      ],
      [
        "p2",
        "second",
        6,
        7,
        "程度与范围",
        "considerably 表程度，across locations 表范围。"
      ]
    ],
    [
      [
        "哪一部分表达对过去的推测？",
        [
          "may vary",
          "may have contributed",
          "across locations"
        ],
        1,
        "may have + 过去分词用于推测过去。"
      ],
      [
        "and 连接什么？",
        [
          "两个完整分句",
          "两个形容词",
          "两个名词"
        ],
        0,
        "两个分句各有主语与限定动词结构。"
      ]
    ],
    [
      "b2-modal-perfect"
    ]
  ],
  [
    "although-study",
    "B2",
    "让步从句与宾语从句",
    null,
    "Although the sample was small, the researchers found that regular exercise was associated with better sleep.",
    "尽管样本规模较小，研究人员发现规律运动与更好的睡眠有关。",
    "The researchers found that regular exercise was associated with better sleep.",
    [
      "Although ",
      "the sample ",
      "was small, ",
      "the researchers ",
      "found ",
      "that ",
      "regular exercise ",
      "was associated with better sleep."
    ],
    [
      [
        "concession",
        null,
        0,
        3,
        "让步状语从句",
        "Although 引出限制条件。"
      ],
      [
        "s1",
        "concession",
        1,
        2,
        "从句主语",
        "the sample。"
      ],
      [
        "v1",
        "concession",
        2,
        3,
        "系表结构",
        "was small 描述样本大小。"
      ],
      [
        "main",
        null,
        3,
        8,
        "主句",
        "研究人员报告发现。"
      ],
      [
        "s2",
        "main",
        3,
        4,
        "主句主语",
        "the researchers。"
      ],
      [
        "v2",
        "main",
        4,
        5,
        "主句谓语",
        "found。"
      ],
      [
        "content",
        "main",
        5,
        8,
        "that 内容从句",
        "that 从句说明研究发现的内容。"
      ],
      [
        "s3",
        "content",
        6,
        7,
        "内容从句主语",
        "regular exercise。"
      ],
      [
        "v3",
        "content",
        7,
        8,
        "从句谓语与补足语",
        "was associated with 表示关联。"
      ]
    ],
    [
      [
        "作者用 although 表达什么关系？",
        [
          "因果",
          "让步",
          "并列"
        ],
        1,
        "尽管样本较小，仍报告研究发现。"
      ],
      [
        "研究发现的准确含义是什么？",
        [
          "运动必然改善睡眠",
          "样本规模很大",
          "运动与更好的睡眠存在关联"
        ],
        2,
        "was associated with 表示关联，不能单凭此句推出确定因果。"
      ]
    ],
    [
      "c1-hedging"
    ]
  ],
  [
    "method-evaluation",
    "C1",
    "方式短语、动名词补足语与嵌套关系从句",
    "c1:spiral-cafe:05:v1",
    "By concentrating on successful transactions, the evaluation risks overlooking the experiences of people who leave before placing an order.",
    "由于聚焦成功交易，这项评估可能忽视那些在下单前离开的人的经历。",
    "The evaluation risks overlooking the experiences of people.",
    [
      "By concentrating on successful transactions, ",
      "the evaluation ",
      "risks ",
      "overlooking ",
      "the experiences of ",
      "people ",
      "who leave ",
      "before placing an order."
    ],
    [
      [
        "method",
        null,
        0,
        1,
        "方式状语",
        "By concentrating on... 说明造成忽视风险的方式。"
      ],
      [
        "main",
        null,
        1,
        8,
        "主句",
        "the evaluation risks overlooking... 表达主要判断。"
      ],
      [
        "subject",
        "main",
        1,
        2,
        "主语",
        "the evaluation 指评估工作。"
      ],
      [
        "verb",
        "main",
        2,
        3,
        "限定动词",
        "risks 表示存在某种风险。"
      ],
      [
        "complement",
        "main",
        3,
        8,
        "动名词补足语",
        "overlooking... 是风险涉及的行动。"
      ],
      [
        "object",
        "complement",
        4,
        8,
        "宾语名词短语",
        "the experiences of people who... 指可能被忽视的经历。"
      ],
      [
        "people",
        "object",
        5,
        8,
        "of 短语中的名词成分",
        "people 带有关系从句。"
      ],
      [
        "relative",
        "people",
        6,
        8,
        "关系从句",
        "who leave before placing an order 修饰 people。"
      ],
      [
        "time",
        "relative",
        7,
        8,
        "时间修饰",
        "before placing an order 说明离开的时间。"
      ]
    ],
    [
      [
        "主句核心判断是什么？",
        [
          "评估可能忽视某些人的经历",
          "交易一定成功",
          "所有顾客都会下单"
        ],
        0,
        "the evaluation risks overlooking... 为主句核心。"
      ],
      [
        "who leave before placing an order 修饰什么？",
        [
          "transactions",
          "evaluation",
          "people"
        ],
        2,
        "关系从句限定 people，即下单前离开的人。"
      ]
    ],
    [
      "c1-method"
    ]
  ]
];
export const sentenceLessons=seeds.map(([key,level,title,unitId,sentence,translation,core,chunks,nodes,questions,courseIds])=>({id:'sentence-v1-'+key,level,title,unitId,sentence,translation,core,chunks,nodes:nodes.map(([id,parent,start,end,label,note])=>({id,parent,start,end,label,note})),courseIds:courseIds.map(id=>'grammar-v1-'+id),questions:questions.map(([prompt,options,answer,explanation],i)=>({id:'sentence-v1-'+key+'-'+(i+1),prompt,options,answer,explanation}))}));
export function publicSentenceQuestion(q:typeof sentenceLessons[number]['questions'][number]){return {id:q.id,prompt:q.prompt,options:q.options}}
export function sentenceSource(lesson:typeof sentenceLessons[number]){return lesson.unitId&&grammarFor(lesson.unitId)?.quote===lesson.sentence?'story-original':'project-original'}
export function validateSentence(lesson:typeof sentenceLessons[number]){
 if(lesson.chunks.join('')!==lesson.sentence)return false;
 if(lesson.unitId&&sentenceSource(lesson)!=='story-original')return false;
 const seen=new Map<string,typeof lesson.nodes[number]>();
 for(const n of lesson.nodes){
  if(seen.has(n.id)||!Number.isInteger(n.start)||!Number.isInteger(n.end)||n.start<0||n.end>lesson.chunks.length||n.start>=n.end)return false;
  if(n.parent){const p=seen.get(n.parent);if(!p||n.start<p.start||n.end>p.end||(n.start===p.start&&n.end===p.end))return false}
  if([...seen.values()].some(x=>x.parent===n.parent&&x.start<n.end&&n.start<x.end))return false;
  seen.set(n.id,n);
 }
 return lesson.chunks.every((_,i)=>lesson.nodes.some(n=>n.parent===null&&n.start<=i&&n.end>i));
}
type Latest={questionId:string;correct:boolean};
export function sentenceProgress(lesson:typeof sentenceLessons[number],rows:readonly Latest[]){
 const latest=new Map<string,boolean>();for(const row of rows)if(!latest.has(row.questionId))latest.set(row.questionId,row.correct);
 const values=lesson.questions.map(q=>latest.get(q.id));
 return {assessed:values.filter(v=>v!==undefined).length,correct:values.filter(v=>v===true).length,missed:values.filter(v=>v===false).length};
}
