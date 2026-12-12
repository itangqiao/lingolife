import {formationLessons} from '../vocabulary/words/word-formation';
type Seed=[string,string,string,string,string,string,string,string,string];
const seeds:Seed[]=[
  [
    "ment",
    "arrange",
    "arrangement",
    "noun",
    "We reached an ____ with the landlord.",
    "安排；协议",
    "arrange 保留词尾 e，再接 -ment，构成 arrangement。",
    "We reached an arrangement with the landlord.",
    "我们与房东达成了一项协议。"
  ],
  [
    "er",
    "teach",
    "teacher",
    "noun",
    "The ____ explained the new rule to the class.",
    "教师",
    "teach + -er 表示从事教学的人。",
    "The teacher explained the new rule to the class.",
    "老师向全班解释了新规则。"
  ],
  [
    "ion",
    "inform",
    "information",
    "noun",
    "We need more ____ before we make a decision.",
    "信息",
    "inform + -ation → information；information 通常是不可数名词。",
    "We need more information before we make a decision.",
    "我们需要更多信息才能作出决定。"
  ],
  [
    "ive",
    "attract",
    "attractive",
    "adjective",
    "The new design is ____ to younger customers.",
    "有吸引力的",
    "attract + -ive → attractive。",
    "The new design is attractive to younger customers.",
    "新设计对年轻顾客有吸引力。"
  ],
  [
    "al",
    "nation",
    "national",
    "adjective",
    "The museum houses a ____ collection of paintings.",
    "国家的；全国性的",
    "nation + -al → national。",
    "The museum houses a national collection of paintings.",
    "博物馆收藏了一批国家级绘画作品。"
  ],
  [
    "un",
    "safe",
    "unsafe",
    "adjective",
    "It is ____ to drive on this road after the storm.",
    "不安全的",
    "un- + safe → unsafe。",
    "It is unsafe to drive on this road after the storm.",
    "暴风雨过后，在这条路上开车不安全。"
  ],
  [
    "re",
    "build",
    "rebuild",
    "verb",
    "The town plans to ____ the damaged bridge.",
    "重建",
    "re- + build → rebuild，表示再次建造。",
    "The town plans to rebuild the damaged bridge.",
    "镇上计划重建受损的桥梁。"
  ],
  [
    "mis",
    "spell",
    "misspell",
    "verb",
    "People sometimes ____ this name.",
    "拼错",
    "mis- + spell → misspell，保留两个 s。",
    "People sometimes misspell this name.",
    "人们有时会拼错这个名字。"
  ],
  [
    "able",
    "wash",
    "washable",
    "adjective",
    "Choose a bag made from ____ fabric.",
    "可洗的",
    "wash + -able → washable。",
    "Choose a bag made from washable fabric.",
    "选择用可洗面料制成的包。"
  ],
  [
    "ness",
    "lonely",
    "loneliness",
    "noun",
    "Joining a club can help reduce ____ among older people.",
    "孤独感",
    "lonely 将 y 变为 i，再添加 -ness。",
    "Joining a club can help reduce loneliness among older people.",
    "参加社团有助于减轻老年人的孤独感。"
  ],
  [
    "ly",
    "quiet",
    "quietly",
    "adverb",
    "Please speak ____ while others are working.",
    "轻声地",
    "quiet + -ly → quietly。",
    "Please speak quietly while others are working.",
    "别人在工作时，请轻声说话。"
  ],
  [
    "ful",
    "hope",
    "hopeful",
    "adjective",
    "We remain ____ about the outcome of the talks.",
    "抱有希望的",
    "hope + -ful → hopeful，保留 e。",
    "We remain hopeful about the outcome of the talks.",
    "我们对会谈结果仍抱有希望。"
  ],
  [
    "less",
    "power",
    "powerless",
    "adjective",
    "The residents felt ____ to stop the flood.",
    "无能为力的",
    "power + -less → powerless。",
    "The residents felt powerless to stop the flood.",
    "居民们感到无力阻止洪水。"
  ],
  [
    "ity",
    "secure",
    "security",
    "noun",
    "The company invested in better data ____.",
    "安全",
    "secure 去掉词尾 e，再接 -ity，形成 security。",
    "The company invested in better data security.",
    "公司投资加强数据安全。"
  ],
  [
    "dis",
    "connect",
    "disconnect",
    "verb",
    "Always ____ the device before cleaning it.",
    "断开连接",
    "dis- + connect → disconnect。",
    "Always disconnect the device before cleaning it.",
    "清洁设备前务必断开连接。"
  ]
];
export const transferItems=seeds.map(([key,base,expected,part,prompt,hint,note,example,translation])=>{
 const lessonId='formation-v1-'+key,lesson=formationLessons.find(l=>l.id===lessonId);
 if(!lesson)throw Error('Missing formation lesson '+lessonId);
 return {questionId:'formation-transfer-v1-'+key,lessonId,kind:lesson.kind,base,expected,part,prompt,hint,note,example,translation};
});
export function transferAnswer(text:string){return text.normalize('NFKC').trim().toLowerCase()}
export function eligibleTransfer(items:readonly typeof transferItems[number][],correctLessons:ReadonlySet<string>,issued:ReadonlySet<string>){
 return items.filter(item=>correctLessons.has(item.lessonId)&&!issued.has(item.questionId));
}
export function firstTransferId(questionId:string){return 'first:'+questionId}
