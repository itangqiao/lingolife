import {spiralGrammar} from './spiral-grammar';
type Question=[string,string[],number,string];
type Seed=[string,string,string,string,string[],string,string,string,string[],string|null,Question[]];
const seeds:Seed[]=[
  [
    "a1-be",
    "A1",
    "be 动词与主语",
    "句子基础",
    [],
    "I'm a student.",
    "我是一名学生。",
    "am / is / are 随主语变化；否定在 be 后加 not。",
    [],
    null,
    [
      [
        "选出自然的自我介绍。",
        [
          "I is a student.",
          "I am a student.",
          "I are a student."
        ],
        1,
        "I 对应 am。"
      ],
      [
        "选出描述两个人的句子。",
        [
          "They is ready.",
          "They am ready.",
          "They are ready."
        ],
        2,
        "复数主语 they 对应 are。"
      ]
    ]
  ],
  [
    "a1-present",
    "A1",
    "一般现在时与主谓一致",
    "动词时态",
    [
      "a1-be"
    ],
    "She works in a small shop.",
    "她在一家小商店工作。",
    "一般现在时描述习惯或常态；第三人称单数肯定句中多数动词加 -s/-es。",
    [
      "third-person-go"
    ],
    null,
    [
      [
        "描述每天发生的事。",
        [
          "He usually walks to school.",
          "He usually walk to school.",
          "He usually walking to school."
        ],
        0,
        "he 为第三人称单数，肯定句用 walks。"
      ],
      [
        "描述两个人的习惯。",
        [
          "My parents watches TV after dinner.",
          "My parents watch TV after dinner.",
          "My parents is watch TV after dinner."
        ],
        1,
        "my parents 为复数，使用原形 watch。"
      ]
    ]
  ],
  [
    "a1-modal",
    "A1",
    "can 与动词原形",
    "情态动词",
    [
      "a1-be"
    ],
    "Can you open the window?",
    "你能打开窗户吗？",
    "can 后接动词原形；疑问句把 can 放到主语前。",
    [],
    "a1:spiral-cafe:01:v1",
    [
      [
        "请求别人重复一遍。",
        [
          "Can you repeating that?",
          "Can you to repeat that?",
          "Can you repeat that?"
        ],
        2,
        "can 后接原形 repeat。"
      ],
      [
        "描述能力。",
        [
          "My sister can swim.",
          "My sister can swims.",
          "My sister cans swim."
        ],
        0,
        "can 不随第三人称单数加 s。"
      ]
    ]
  ],
  [
    "a2-count",
    "A2",
    "可数与不可数名词",
    "名词与限定词",
    [
      "a1-be"
    ],
    "We need some equipment.",
    "我们需要一些设备。",
    "可数单数通常需要限定词；equipment、furniture、information、advice 等常见义项通常不可数。",
    [
      "information-count",
      "advice-count"
    ],
    null,
    [
      [
        "选择自然的购买描述。",
        [
          "We bought two furnitures.",
          "We bought some furniture.",
          "We bought a furniture."
        ],
        1,
        "furniture 常作不可数名词，some furniture 合适。"
      ],
      [
        "选择自然的工作描述。",
        [
          "The team has three tasks to finish.",
          "The team has three task to finish.",
          "The team has a tasks to finish."
        ],
        0,
        "task 可数，three 后用复数 tasks。"
      ]
    ]
  ],
  [
    "a2-time",
    "A2",
    "时间从句",
    "从句",
    [
      "a1-present"
    ],
    "I'll call you when I arrive.",
    "我到了就给你打电话。",
    "when、before、after 等引导时间从句；表达未来时间时从句通常用一般现在时。",
    [],
    "a2:spiral-cafe:02:v1",
    [
      [
        "选出关于明天的自然安排。",
        [
          "I'll message you when I arrive tomorrow.",
          "I'll message you when I will arrives tomorrow.",
          "I'll message you when arriving I tomorrow."
        ],
        0,
        "未来时间从句 when I arrive 使用一般现在时。"
      ],
      [
        "选择自然的时间表达。",
        [
          "Check the address before you leaves.",
          "Check the address before you leave.",
          "Check the address before you to leave."
        ],
        1,
        "before 后可接主语和谓语组成的完整从句。"
      ]
    ]
  ],
  [
    "a2-past",
    "A2",
    "一般过去时",
    "动词时态",
    [
      "a1-present"
    ],
    "We visited the museum yesterday.",
    "我们昨天去了博物馆。",
    "一般过去时描述过去已发生的动作；did 后接动词原形。",
    [],
    null,
    [
      [
        "描述昨天的活动。",
        [
          "We see a film yesterday.",
          "We seeing a film yesterday.",
          "We saw a film yesterday."
        ],
        2,
        "yesterday 表示过去，see 的过去式是 saw。"
      ],
      [
        "询问过去发生的动作。",
        [
          "Did she send the email?",
          "Did she sent the email?",
          "Does she sent the email?"
        ],
        0,
        "did 后接动词原形 send。"
      ]
    ]
  ],
  [
    "b1-pattern",
    "B1",
    "动词与介词搭配",
    "动词结构",
    [
      "a1-present"
    ],
    "I'm interested in photography.",
    "我对摄影感兴趣。",
    "词汇常带固定介词；depend on、interested in 等应在完整语境中学习。",
    [
      "depend-on",
      "interested-in"
    ],
    null,
    [
      [
        "选择表达对某事感兴趣的自然句子。",
        [
          "She's interested to photography.",
          "She's interested in photography.",
          "She's interested on photography."
        ],
        1,
        "be interested in + 名词。"
      ],
      [
        "选择表达取决于的自然句子。",
        [
          "Success depends from preparation.",
          "Success depends of preparation.",
          "Success depends on preparation."
        ],
        2,
        "depend on 为常用搭配。"
      ]
    ]
  ],
  [
    "b1-gerund",
    "B1",
    "动名词与不定式",
    "动词结构",
    [
      "a2-time",
      "a1-modal"
    ],
    "They suggested taking the train.",
    "他们建议坐火车。",
    "suggest、avoid 等常接 -ing；decide、hope 等常接 to + 动词原形。不同动词搭配需要独立记忆。",
    [],
    "b1:spiral-cafe:03:v1",
    [
      [
        "选择自然的建议。",
        [
          "She suggested waiting outside.",
          "She suggested to wait outside.",
          "She suggested wait outside."
        ],
        0,
        "suggest doing 是常见建议结构。"
      ],
      [
        "选择自然的决定表达。",
        [
          "We decided leaving early.",
          "We decided leave early.",
          "We decided to leave early."
        ],
        2,
        "decide to do 表示决定做某事。"
      ]
    ]
  ],
  [
    "b1-perfect",
    "B1",
    "现在完成时与过去时",
    "动词时态",
    [
      "a2-past"
    ],
    "I've lived here for three years.",
    "我在这里住了三年了。",
    "have/has + 过去分词可连接过去与现在；明确已结束的过去时间通常使用一般过去时。",
    [],
    null,
    [
      [
        "说话人仍住在这里。",
        [
          "I live here since 2023.",
          "I've lived here since 2023.",
          "I lived here since 2023."
        ],
        1,
        "since 加过去时间点，持续至今可用现在完成时。"
      ],
      [
        "描述已结束的昨天。",
        [
          "I have met him yesterday.",
          "I meet him yesterday.",
          "I met him yesterday."
        ],
        2,
        "yesterday 是已结束的过去时间。"
      ]
    ]
  ],
  [
    "b2-affect",
    "B2",
    "及物动词与名词结构",
    "动词结构",
    [
      "a1-modal",
      "a2-count"
    ],
    "Stress can affect sleep.",
    "压力可能影响睡眠。",
    "affect 常作及物动词，直接接宾语；effect 常作名词，用 have an effect on。",
    [
      "can-affect"
    ],
    null,
    [
      [
        "选择自然的动词表达。",
        [
          "Noise may affect concentration.",
          "Noise may affect on concentration.",
          "Noise may effect on concentration."
        ],
        0,
        "affect 直接接宾语。"
      ],
      [
        "选择自然的名词结构。",
        [
          "Noise has an affect on concentration.",
          "Noise has an effect on concentration.",
          "Noise has effect concentration."
        ],
        1,
        "have an effect on 是常见名词结构。"
      ]
    ]
  ],
  [
    "b2-modal-perfect",
    "B2",
    "情态动词完成式",
    "情态动词",
    [
      "a1-modal",
      "b1-perfect"
    ],
    "She may have missed the train.",
    "她可能错过了火车。",
    "may have + 过去分词表达对过去的可能性推测。",
    [],
    "b2:spiral-cafe:04:v1",
    [
      [
        "对已经发生的事情表达不确定。",
        [
          "He may have forget the meeting.",
          "He may forgetting the meeting.",
          "He may have forgotten the meeting."
        ],
        2,
        "may have 后接过去分词 forgotten。"
      ],
      [
        "对过去的原因提出可能解释。",
        [
          "The rain may have delayed the flight.",
          "The rain may have delay the flight.",
          "The rain may has delayed the flight."
        ],
        0,
        "may have delayed 表达对过去的推测。"
      ]
    ]
  ],
  [
    "b2-relative",
    "B2",
    "关系从句与非限定性补充",
    "从句",
    [
      "a2-time"
    ],
    "The library, which opened in June, is popular.",
    "这座六月开馆的图书馆很受欢迎。",
    "非限定性关系从句用逗号分隔补充信息，通常用 who 或 which，不能用 that 替代。",
    [],
    null,
    [
      [
        "补充说明唯一指定的图书馆。",
        [
          "The library, that opened in June, is popular.",
          "The library, which opened in June, is popular.",
          "The library, it opened in June, is popular."
        ],
        1,
        "逗号分隔的补充从句用 which。"
      ],
      [
        "补充说明已经明确身份的人。",
        [
          "My brother, who lives abroad, is visiting.",
          "My brother, that lives abroad, is visiting.",
          "My brother, he lives abroad, is visiting."
        ],
        0,
        "非限定性关系从句指人用 who。"
      ]
    ]
  ],
  [
    "c1-method",
    "C1",
    "方式从句与逻辑主语",
    "复杂句法",
    [
      "b1-gerund",
      "b2-relative"
    ],
    "By comparing the results, researchers can identify trends.",
    "通过比较结果，研究人员可以识别趋势。",
    "by + -ing 说明方式；明确主句主语与该动作的逻辑执行者，避免悬垂修饰。",
    [],
    "c1:spiral-cafe:05:v1",
    [
      [
        "选择清楚说明谁执行比较动作的句子。",
        [
          "By comparing the samples, the report was published.",
          "By comparing the samples, the samples were stored.",
          "By comparing the samples, the team identified a difference."
        ],
        2,
        "the team 是 comparing 的逻辑执行者。"
      ],
      [
        "选择逻辑主语清楚的方式表达。",
        [
          "By interviewing residents, researchers collected evidence.",
          "By interviewing residents, the evidence was surprising.",
          "By interviewing residents, the building was repaired."
        ],
        0,
        "researchers 是 interviewing 的执行者。"
      ]
    ]
  ],
  [
    "c1-hedging",
    "C1",
    "谨慎论证与可能性",
    "学术表达",
    [
      "b2-modal-perfect",
      "b2-affect"
    ],
    "The findings suggest that the policy may reduce waste.",
    "研究结果表明该政策可能减少浪费。",
    "suggest、may、could 等可以保留证据的不确定性；论证应匹配证据强度。",
    [],
    null,
    [
      [
        "初步结果只提示可能存在关联，选出保留不确定性的句子。",
        [
          "The initial results prove the policy always works.",
          "The initial results suggest that the policy may help.",
          "The initial results guarantee that the policy will help."
        ],
        1,
        "suggest 与 may 保留初步证据的谨慎程度。"
      ],
      [
        "研究观察到相关性但没有证明因果，选择适当表达。",
        [
          "The results establish a universal causal law.",
          "The results prove that exercise prevents every illness.",
          "The results indicate a possible association between exercise and health."
        ],
        2,
        "possible association 表达关联而非确定因果。"
      ]
    ]
  ],
  [
    "c1-embedded",
    "C1",
    "嵌入式疑问与陈述语序",
    "复杂句法",
    [
      "b2-relative",
      "a2-time"
    ],
    "The analysis examines how the data were collected.",
    "这项分析考察数据是如何收集的。",
    "嵌入式疑问从句一般使用陈述语序；被动结构可突出研究对象。",
    [],
    null,
    [
      [
        "选择语序自然的研究描述。",
        [
          "The report explains how the survey was conducted.",
          "The report explains how was the survey conducted.",
          "The report explains how did the survey conduct."
        ],
        0,
        "how 后用主语 the survey 加谓语 was conducted。"
      ],
      [
        "选择自然的间接疑问。",
        [
          "We need to establish whether are the figures reliable.",
          "We need to establish whether the figures are reliable.",
          "We need to establish whether do the figures reliable."
        ],
        1,
        "whether 后用陈述语序 the figures are reliable。"
      ]
    ]
  ]
];
export const grammarCourses=seeds.map(([id,level,title,category,requires,example,translation,note,errorTopics,spiralUnit,questions])=>({id:'grammar-v1-'+id,level,title,category,requires:requires.map(r=>'grammar-v1-'+r),example,translation,note,errorTopics,spiralUnit,questions:questions.map(([prompt,options,answer,explanation],i)=>({id:'grammar-v1-'+id+'-'+(i+1),prompt,options,answer,explanation}))}));
export const grammarLevels=['A1','A2','B1','B2','C1'] as const;
export function publicGrammarQuestion(q:typeof grammarCourses[number]['questions'][number]){return {id:q.id,prompt:q.prompt,options:q.options}}
type Latest={questionId:string;correct:boolean};
export function courseProgress(course:typeof grammarCourses[number],rows:readonly Latest[]){
 const latest=new Map<string,boolean>();for(const r of rows)if(!latest.has(r.questionId))latest.set(r.questionId,r.correct);
 const results=course.questions.map(q=>({id:q.id,correct:latest.get(q.id)??null}));
 return {assessed:results.filter(q=>q.correct!==null).length,correct:results.filter(q=>q.correct===true).length,missed:results.filter(q=>q.correct===false).length,results};
}
type Progress=ReturnType<typeof courseProgress>;
export function courseRecommendation(course:typeof grammarCourses[number],progress:ReadonlyMap<string,Progress>,errorCounts:ReadonlyMap<string,number>){
 const own=progress.get(course.id)!;
 const prerequisites=course.requires.filter(id=>{const p=progress.get(id),c=grammarCourses.find(x=>x.id===id)!;return !p||p.correct!==c.questions.length});
 const linked=course.errorTopics.reduce((n,id)=>n+(errorCounts.get(id)||0),0);
 return {prerequisites,linked,reason:own.missed?'recent-miss':linked&&own.correct!==course.questions.length?'linked-error':own.assessed<course.questions.length?'unassessed':'latest-correct'};
}
export function recommendGrammar(level:string,progress:ReadonlyMap<string,Progress>,errors:ReadonlyMap<string,number>){
 const scope=grammarCourses.filter(c=>c.level===level);
 const rank=(c:typeof grammarCourses[number])=>{const r=courseRecommendation(c,progress,errors);return r.reason==='recent-miss'?0:r.reason==='linked-error'?1:r.reason==='unassessed'?2:3};
 const ordered=scope.slice().sort((a,b)=>rank(a)-rank(b)||courseRecommendation(b,progress,errors).linked-courseRecommendation(a,progress,errors).linked);
 const next=ordered.find(c=>rank(c)<3);
 if(!next)return null;
 const seen=new Set<string>();
 function walk(c:typeof grammarCourses[number]):typeof grammarCourses[number]{
  if(seen.has(c.id))return c;seen.add(c.id);
  const pending=courseRecommendation(c,progress,errors).prerequisites;
  const first=grammarCourses.find(x=>pending.includes(x.id));
  return first?walk(first):c;
 }
 return {targetId:next.id,recommendedId:walk(next).id};
}
export function spiralLessonForCourse(course:typeof grammarCourses[number]){return spiralGrammar.find(x=>x.unitId===course.spiralUnit)}
