export type SemanticMember={word:string;part:string;meaning:string;usage:string;collocation:string;example:string;translation:string};
type SeedMember=[string,string,string,string,string,string,string,string,string,string[],string,string];
export const semanticKinds=['confusable','semantic','intensity','register'] as const;
export type SemanticKind=typeof semanticKinds[number];
type Dimension={label:string;note:string;items:[string,string][]};
const dimensions:Record<string,Dimension>={
  "anger": {
    "label": "愤怒程度（常见体感）",
    "note": "此顺序用于典型情境，语气与修饰语可能改变实际强度。",
    "items": [
      [
        "annoyed",
        "轻微烦恼"
      ],
      [
        "angry",
        "明确愤怒"
      ],
      [
        "furious",
        "极度愤怒"
      ]
    ]
  },
  "temperature": {
    "label": "体感寒冷程度",
    "note": "描述常见体感用法；不是具体摄氏温度。",
    "items": [
      [
        "cool",
        "偏凉"
      ],
      [
        "cold",
        "寒冷"
      ],
      [
        "freezing",
        "极冷"
      ]
    ]
  },
  "requests": {
    "label": "沟通功能与语域",
    "note": "并列比较使用条件；正式性与词义、句型共同决定选词。",
    "items": [
      [
        "ask",
        "通用询问／请求"
      ],
      [
        "request",
        "书面请求"
      ],
      [
        "inquire",
        "较正式询问信息"
      ]
    ]
  },
  "acquisition": {
    "label": "取得方式与语域",
    "note": "buy 与 purchase 都可表示购买；acquire 的取得范围更广。",
    "items": [
      [
        "buy",
        "日常购买"
      ],
      [
        "purchase",
        "常见于书面交易"
      ],
      [
        "acquire",
        "获得／习得"
      ]
    ]
  }
};
type SeedGroup=[string,string,SemanticKind,string,SeedMember[]];
const seeds:SeedGroup[]=[
  [
    "movement",
    "上升、出现与唤起",
    "confusable",
    "用及物性、主语和常见搭配区分动作。",
    [
      [
        "raise",
        "v.",
        "举起；提高；提出",
        "及物动词，通常有直接宾语。",
        "raise your hand",
        "Please raise your hand before speaking.",
        "发言前请举手。",
        "The company plans to ____ salaries next year.",
        "提高工资（动词，有宾语）",
        [
          "raise",
          "rise",
          "arise",
          "arouse"
        ],
        "raise salaries 是提高工资；rise 表示自行上升。",
        "公司计划明年提高工资。"
      ],
      [
        "rise",
        "v.",
        "上升；升起",
        "常作不及物动词，主语本身发生上升。",
        "prices rise",
        "Prices often rise during the holiday season.",
        "节日期间物价经常上涨。",
        "The sun will ____ at six tomorrow.",
        "太阳升起（不及物）",
        [
          "raise",
          "rise",
          "arise",
          "arouse"
        ],
        "rise 可表示太阳升起，raise 通常需要宾语。",
        "明天太阳将在六点升起。"
      ],
      [
        "arise",
        "v.",
        "出现；产生",
        "较正式的不及物动词，常指问题、机会或情况出现。",
        "problems arise",
        "Unexpected problems may arise during testing.",
        "测试期间可能出现意外问题。",
        "If a problem should ____, contact the support team.",
        "问题出现",
        [
          "raise",
          "rise",
          "arise",
          "arouse"
        ],
        "a problem arises 表示问题出现。",
        "如果出现问题，请联系支持团队。"
      ],
      [
        "arouse",
        "v.",
        "唤起；激起",
        "及物动词，常用于情绪、兴趣等。",
        "arouse curiosity",
        "The exhibition can arouse curiosity about science.",
        "展览能够激发人们对科学的好奇心。",
        "The mysterious message may ____ curiosity.",
        "激发好奇心",
        [
          "rise",
          "arise",
          "arouse"
        ],
        "arouse curiosity 是唤起好奇心。",
        "这条神秘的信息可能激发好奇心。"
      ]
    ]
  ],
  [
    "effects",
    "影响与结果",
    "confusable",
    "区分词性和固定表达；部分动词在其他语境可互换。",
    [
      [
        "affect",
        "v.",
        "影响",
        "常表示对事物产生影响；此处学习常用动词义。",
        "affect health",
        "Poor sleep can affect your health.",
        "睡眠不足会影响健康。",
        "The medicine may ____ your ability to drive.",
        "影响驾驶能力",
        [
          "affect",
          "effect"
        ],
        "affect 表示影响；effect 作动词常指使某事发生。",
        "这种药可能影响你的驾驶能力。"
      ],
      [
        "effect",
        "n.",
        "效果；作用",
        "常见名词义指结果或作用；也可作动词。",
        "take effect",
        "The new rules take effect tomorrow.",
        "新规定明天生效。",
        "The agreement will take ____ on Monday.",
        "生效（固定表达）",
        [
          "affect",
          "effect",
          "impact",
          "influence"
        ],
        "take effect 是生效的固定表达。",
        "协议将于星期一生效。"
      ],
      [
        "influence",
        "n./v.",
        "影响；影响力",
        "常涉及对行为、判断或发展的影响。",
        "under the influence of",
        "He was driving under the influence of alcohol.",
        "他酒后驾车。",
        "It is illegal to drive under the ____ of alcohol.",
        "受酒精影响（固定表达）",
        [
          "effect",
          "impact",
          "influence"
        ],
        "under the influence of alcohol 是常用固定表达。",
        "酒后驾车是违法的。"
      ],
      [
        "impact",
        "n./v.",
        "影响；冲击",
        "可强调明显影响或物理冲击；部分语境与 effect 重叠。",
        "impact assessment",
        "The project requires an environmental impact assessment.",
        "该项目需要环境影响评估。",
        "The council commissioned an environmental ____ assessment.",
        "环境影响评估（固定术语）",
        [
          "affect",
          "effect",
          "influence",
          "impact"
        ],
        "environmental impact assessment 是固定专业表达。",
        "委员会委托开展环境影响评估。"
      ]
    ]
  ],
  [
    "speech",
    "说话与交流",
    "semantic",
    "观察宾语、语言名称、引用内容和介词搭配。",
    [
      [
        "say",
        "v.",
        "说；表达",
        "重点在说出的内容，可直接引用话语。",
        "say something",
        "She did not say anything about the trip.",
        "她没有说任何关于这次旅行的事。",
        "I heard him ____ 'thank you'.",
        "直接引用说出的话",
        [
          "say",
          "tell",
          "speak",
          "talk"
        ],
        "say 可直接接引用内容。",
        "我听见他说了谢谢。"
      ],
      [
        "tell",
        "v.",
        "告诉；讲述",
        "常接人作为宾语，再接信息。",
        "tell someone the truth",
        "Please tell me the truth.",
        "请告诉我真相。",
        "Could you ____ me your name?",
        "告诉某人信息",
        [
          "say",
          "tell",
          "speak",
          "talk"
        ],
        "tell someone something 是常见双宾语结构。",
        "你能告诉我你的名字吗？"
      ],
      [
        "speak",
        "v.",
        "说话；讲某种语言",
        "常用于语言能力，也可指较正式地讲话。",
        "speak English",
        "She can speak English fluently.",
        "她能流利地说英语。",
        "Can you ____ French?",
        "使用某种语言",
        [
          "say",
          "tell",
          "speak",
          "talk"
        ],
        "speak French 是表达语言能力的自然搭配。",
        "你会说法语吗？"
      ],
      [
        "talk",
        "v.",
        "交谈",
        "常接 about 话题或 to/with 交谈对象。",
        "talk about a problem",
        "We talked about our plans over lunch.",
        "我们午餐时谈了计划。",
        "We need to ____ about the budget.",
        "交谈某个话题",
        [
          "say",
          "tell",
          "talk"
        ],
        "talk about a topic 表示谈论某个话题；speak about 也是可能表达，本题未列入选项。",
        "我们需要谈谈预算。"
      ]
    ]
  ],
  [
    "exchange",
    "借入、借出与租用",
    "semantic",
    "从物品流向和付费条件理解差异。",
    [
      [
        "borrow",
        "v.",
        "借入",
        "暂时取得物品，之后归还。",
        "borrow a book from someone",
        "I borrowed a book from the library.",
        "我从图书馆借了一本书。",
        "May I ____ your notes until tomorrow, free of charge?",
        "向对方借入",
        [
          "borrow",
          "lend",
          "rent"
        ],
        "borrow 表示借入；lend 表示借出。",
        "我能免费借你的笔记用到明天吗？"
      ],
      [
        "lend",
        "v.",
        "借出",
        "将物品暂时给他人使用。",
        "lend someone a hand",
        "Could you lend me your pen?",
        "你能借我一支笔吗？",
        "Could you ____ me your umbrella for a moment?",
        "把雨伞借给我",
        [
          "borrow",
          "lend",
          "rent"
        ],
        "lend someone something 表示把某物借给某人。",
        "你能把雨伞借给我一会儿吗？"
      ],
      [
        "rent",
        "v.",
        "租用；出租",
        "通常涉及租金，可从租客或出租者角度使用。",
        "rent a flat",
        "They rent a flat near the station.",
        "他们在车站附近租了一套公寓。",
        "We plan to ____ a flat for six months and pay monthly.",
        "付费租用",
        [
          "borrow",
          "lend",
          "rent"
        ],
        "rent a flat 表示租住公寓；按月付费是重要语境。",
        "我们计划租一套公寓六个月，按月付租金。"
      ]
    ]
  ],
  [
    "employment",
    "工作与职业",
    "semantic",
    "关注可数性、具体职位与长期职业发展。",
    [
      [
        "job",
        "n.",
        "职位；一份工作",
        "可数名词，常指一个具体岗位。",
        "apply for a job",
        "He applied for a job at the hospital.",
        "他申请了医院的一份工作。",
        "She applied for a ____ as a nurse.",
        "申请具体职位",
        [
          "job",
          "work",
          "career"
        ],
        "a job as a nurse 指护士职位；work 通常不可数。",
        "她申请了一份护士工作。"
      ],
      [
        "work",
        "n./v.",
        "工作；劳动",
        "作为普通劳动义名词时通常不可数。",
        "a lot of work",
        "I have a lot of work today.",
        "我今天有很多工作。",
        "I still have a lot of ____ to finish.",
        "尚需完成的工作量",
        [
          "job",
          "work",
          "career"
        ],
        "a lot of work 可直接表示大量工作；可数的 job 在此通常用复数。",
        "我还有很多工作要完成。"
      ],
      [
        "career",
        "n.",
        "职业生涯",
        "强调较长期的职业经历及发展。",
        "pursue a career in",
        "She hopes to pursue a career in medicine.",
        "她希望从事医学职业。",
        "After a long ____ in teaching, he retired at sixty-five.",
        "长期职业生涯",
        [
          "job",
          "work",
          "career"
        ],
        "a long career in teaching 强调多年的职业经历。",
        "他从事教学多年后，于六十五岁退休。"
      ]
    ]
  ],
  [
    "performance",
    "效率、效果与产出",
    "semantic",
    "区分资源利用、目标达成和成果产出。",
    [
      [
        "efficient",
        "adj.",
        "高效的",
        "强调减少时间、能源等资源的浪费。",
        "energy-efficient",
        "The building uses energy-efficient lighting.",
        "这栋楼使用节能照明。",
        "The new machine is more energy-____ than the old one.",
        "节能（复合形容词）",
        [
          "efficient",
          "effective",
          "productive"
        ],
        "energy-efficient 是节能的常用复合形容词。",
        "新机器比旧机器更节能。"
      ],
      [
        "effective",
        "adj.",
        "有效的",
        "强调实现预期效果。",
        "effective treatment",
        "The doctor recommended an effective treatment.",
        "医生推荐了一种有效的治疗方法。",
        "The treatment was ____ in reducing pain.",
        "成功达到减轻疼痛的目标",
        [
          "efficient",
          "effective",
          "productive"
        ],
        "effective in doing 表示在实现特定效果方面有效；这里关注疼痛是否减轻。",
        "这种治疗有效减轻了疼痛。"
      ],
      [
        "productive",
        "adj.",
        "富有成效的；多产的",
        "强调产生有价值的成果。",
        "a productive meeting",
        "We had a productive meeting and agreed on a plan.",
        "我们的会议很有成效，并达成了一项计划。",
        "It was a ____ afternoon: I completed three reports and drafted a proposal.",
        "成果多、产出丰富",
        [
          "efficient",
          "effective",
          "productive"
        ],
        "productive 强调产出的成果；其他词可能在不同侧重点下适用，本题指定产出。",
        "这是一个富有成效的下午：我完成了三份报告，还起草了一项提案。"
      ]
    ]
  ],
  [
    "anger",
    "愤怒程度与情绪表达",
    "intensity",
    "在同类愤怒语境中，annoyed 常偏轻微，angry 表达愤怒，furious 表示极强愤怒。实际感受取决于语气、修饰语和事件。",
    [
      [
        "annoyed",
        "adj.",
        "恼火的；烦恼的",
        "常用于被小麻烦、反复打扰引起的不快。",
        "slightly annoyed",
        "I was slightly annoyed by the constant notifications.",
        "不断弹出的通知让我有点烦。",
        "The small delay left me a little ____ rather than truly angry.",
        "轻微不快，尚未达到真正愤怒",
        [
          "annoyed",
          "angry",
          "furious"
        ],
        "annoyed 常表示因小麻烦而烦恼。a little 与此处轻微不快的语境相符。",
        "这次小小的延误让我有点烦，而没有真的生气。"
      ],
      [
        "angry",
        "adj.",
        "生气的；愤怒的",
        "通用的愤怒表达，强度随上下文改变。",
        "angry about the decision",
        "She was angry about the unfair decision.",
        "她对这个不公平的决定感到愤怒。",
        "He felt ____ about the unfair treatment, but he was far from furious.",
        "表达明显愤怒，但未达到极端程度",
        [
          "annoyed",
          "angry",
          "furious"
        ],
        "这里用通用的 angry 表达明确的愤怒；far from furious 限定了程度。",
        "他对不公平的待遇感到愤怒，但远未达到暴怒的程度。"
      ],
      [
        "furious",
        "adj.",
        "暴怒的；极其愤怒的",
        "用于非常强烈的愤怒；常见 absolutely furious。",
        "absolutely furious",
        "She was absolutely furious when she discovered the deception.",
        "发现被骗后，她勃然大怒。",
        "When he learned that his savings had been stolen, he was absolutely ____.",
        "极度愤怒；自然搭配 absolutely",
        [
          "annoyed",
          "angry",
          "furious"
        ],
        "furious 本身表达极度愤怒，absolutely furious 是常见搭配。",
        "得知自己的积蓄被盗后，他勃然大怒。"
      ]
    ]
  ],
  [
    "temperature",
    "寒冷程度与感受",
    "intensity",
    "cool、cold、freezing 在谈论天气体感时可以形成大致梯度。freezing 在口语中常作夸张表达，实际温度需另行测量。",
    [
      [
        "cool",
        "adj.",
        "凉爽的；偏凉的",
        "天气体感略凉，通常没有强烈寒冷感。",
        "a cool evening",
        "We enjoyed a cool evening by the river.",
        "我们在河边度过了一个凉爽的夜晚。",
        "The room was pleasantly ____, so nobody needed a coat.",
        "舒适的凉爽感",
        [
          "cool",
          "cold",
          "freezing"
        ],
        "pleasantly cool 表示让人觉得舒服的凉意。",
        "房间凉爽宜人，所以大家都不用穿外套。"
      ],
      [
        "cold",
        "adj.",
        "冷的；寒冷的",
        "日常通用的寒冷表达，程度取决于上下文。",
        "cold weather",
        "Cold weather can make the roads slippery.",
        "寒冷天气可能使道路湿滑。",
        "It was ____ enough to need a jacket, but nowhere near freezing.",
        "明显寒冷，需要外套，但并非极冷",
        [
          "cool",
          "cold",
          "freezing"
        ],
        "cold 表示一般意义上的寒冷。这里明确需要外套，同时排除了极冷。",
        "天气冷得需要穿夹克，但远没有冷到冰点附近。"
      ],
      [
        "freezing",
        "adj.",
        "极冷的；冷得要命的",
        "口语常用来强调体感极冷；freezing temperature 也可涉及结冰温度。",
        "absolutely freezing",
        "It's absolutely freezing outside today.",
        "今天外面冷得要命。",
        "After waiting outside in the icy wind for an hour, I was absolutely ____.",
        "体感极冷；强烈强调",
        [
          "cool",
          "cold",
          "freezing"
        ],
        "absolutely freezing 自然表达强烈寒冷感；这里描述体感。",
        "在刺骨寒风中等了一个小时后，我冷得要命。"
      ]
    ]
  ],
  [
    "requests",
    "询问、请求与正式沟通",
    "register",
    "ask、request、inquire 的区别既涉及语域，也涉及请求物品或行动、询问信息等不同功能。正式程度不能脱离句法与语境排序。",
    [
      [
        "ask",
        "v.",
        "询问；请求",
        "广泛用于日常和正式场合；ask someone to do something 是常见请求结构。",
        "ask for help",
        "Don't hesitate to ask for help.",
        "有需要就尽管求助。",
        "Could I ____ you a quick question?",
        "日常直接询问某人；双宾语",
        [
          "ask",
          "request",
          "inquire"
        ],
        "ask someone a question 是自然表达。request 与 inquire 在此双宾语结构中不合适。",
        "我能快速问你一个问题吗？"
      ],
      [
        "request",
        "v.",
        "正式请求；要求",
        "常见于行政、服务或书面请求；request something 或 request that...。",
        "request a refund",
        "Customers may request a refund within thirty days.",
        "顾客可在三十天内申请退款。",
        "Applicants must formally ____ permission in writing.",
        "正式书面申请许可",
        [
          "ask",
          "request",
          "inquire"
        ],
        "request permission 是直接接宾语的正式表达；ask 在这里通常需要 for。",
        "申请人必须以书面形式正式申请许可。"
      ],
      [
        "inquire",
        "v.",
        "询问；打听",
        "较正式，强调获取信息；常见 inquire about/into，英式拼写也常见 enquire。",
        "inquire about availability",
        "I'm writing to inquire about room availability.",
        "我写信询问是否有空房。",
        "In a formal enquiry, I would like to ____ about the status of my application.",
        "正式询问信息；与 about 连用",
        [
          "ask",
          "request",
          "inquire"
        ],
        "inquire about 是较正式的询问方式；ask about 语法正确，也可用于正式场合，本题指定较正式的选词。",
        "在这封正式询问信中，我想了解申请的处理状态。"
      ]
    ]
  ],
  [
    "acquisition",
    "购买、取得与书面表达",
    "register",
    "buy、purchase、acquire 的语域与含义不同：购买可以用 buy 或 purchase；acquire 涵盖购买以外的取得方式。",
    [
      [
        "buy",
        "v.",
        "买；购买",
        "日常通用，口语自然，在正式文字中也可以使用。",
        "buy groceries",
        "I need to buy some groceries on the way home.",
        "我回家路上需要买些食品杂货。",
        "In a casual text to a friend: Can you ____ some milk on your way home?",
        "朋友间随口请求购买牛奶",
        [
          "buy",
          "purchase",
          "acquire"
        ],
        "buy 最自然地符合日常聊天；purchase 语法成立但较书面，acquire 不直接强调付款购买。",
        "朋友间的随口请求：你回家路上能买些牛奶吗？"
      ],
      [
        "purchase",
        "v.",
        "购买",
        "常用于交易、票务、采购及说明文字；与 buy 在很多语境中均可表达付款购买。",
        "purchase a ticket",
        "You can purchase tickets at the entrance.",
        "你可以在入口处购买门票。",
        "In a formal procurement notice: The department will ____ new equipment through approved suppliers.",
        "采购公告；强调正式书面购买用语",
        [
          "buy",
          "purchase",
          "acquire"
        ],
        "purchase 符合正式采购文字的语域；buy 也可以表示购买，本题指定书面采购措辞。",
        "正式采购公告：该部门将通过获批供应商购买新设备。"
      ],
      [
        "acquire",
        "v.",
        "获得；取得；习得",
        "强调获得或形成某种所有权、能力、知识等；不必涉及付款。",
        "acquire skills",
        "Students acquire practical skills through experience.",
        "学生通过实践习得实用技能。",
        "Children ____ their first language through everyday interaction.",
        "自然习得语言能力",
        [
          "buy",
          "purchase",
          "acquire"
        ],
        "acquire a language 表示习得语言；buy 和 purchase 表示购买，语义不合适。",
        "儿童通过日常互动习得母语。"
      ]
    ]
  ]
];
export const semanticGroups=seeds.map(([key,title,kind,summary,members])=>({id:'semantic-v1-'+key,title,kind,summary,dimension:dimensions[key]||null,members:members.map(([word,part,meaning,usage,collocation,example,translation])=>({word,part,meaning,usage,collocation,example,translation}))}));
export const semanticQuestions=seeds.flatMap(([key,,, ,members])=>members.map(([word,,,,,,,prompt,hint,choices,explanation,translation],i)=>{
 const id='semantic-v1-'+key+'-'+(i+1),options=choices.filter(w=>w!==word);
 const answer=[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%(options.length+1);
 options.splice(answer,0,word);
 return {id,groupId:'semantic-v1-'+key,prompt,hint,options,answer,expected:word,explanation,example:prompt.replace('____',word),translation};
}));
export function semanticForWord(word:string){return semanticGroups.filter(g=>g.members.some(m=>m.word===word)).map(g=>({id:g.id,title:g.title,kind:g.kind,words:g.members.map(m=>m.word)}))}
export function filterSemanticQuestions(groupId:string,kind?:string){
 return semanticQuestions.filter(q=>(groupId==='all'||q.groupId===groupId)&&(!kind||kind==='all'||semanticGroups.some(g=>g.id===q.groupId&&g.kind===kind)));
}
export function publicSemanticQuestion(q:typeof semanticQuestions[number]){const {id,groupId,prompt,hint,options}=q;return {id,groupId,prompt,hint,options}}
export function rankSemantic<T extends {id:string}>(items:readonly T[],recent:readonly {questionId:string;correct:boolean}[]){
 const latest=new Map<string,boolean>();for(const row of recent)if(!latest.has(row.questionId))latest.set(row.questionId,row.correct);
 const rank=(id:string)=>latest.get(id)===false?0:latest.has(id)?2:1;
 return [...items].sort((a,b)=>rank(a.id)-rank(b.id));
}
